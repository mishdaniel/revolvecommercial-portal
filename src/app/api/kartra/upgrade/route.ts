import { NextResponse } from "next/server";
import { setMemberTierByEmail, SignupError, type MemberTier } from "@/lib/provision";
import { membershipExpiry } from "@/lib/membership";
import { looksLikeAnalysis, creditsForKartraProduct } from "@/lib/payments";
import { grantAnalysisFromKartra } from "@/lib/analysis_grant";

/**
 * Kartra payment webhook → upgrade a member to Elite (call 2026-06-29).
 *
 * When a member pays in the Kartra funnel, Kartra POSTs here and we flip their
 * portal role to elite_vip (matched by email; account created at that tier if
 * they paid before joining the free list). Payment itself stays in Kartra.
 *
 * Security: requires KARTRA_WEBHOOK_SECRET to be set AND to match the value sent
 * by Kartra (in the `secret` field or the `x-kartra-secret` header). Without the
 * env var configured, the endpoint refuses all calls (never an open upgrade).
 *
 * Kartra can post JSON or form-encoded; we accept either and look for the email
 * under common keys. An optional `tier`/`action` (`free`/`cancel`) can downgrade,
 * and the plan name (Basic/Pro/Premium) is recorded on the profile when present,
 * along with when the paid period ends so lapsed members are swept to free_vip.
 */
export async function POST(req: Request) {
  const expected = process.env.KARTRA_WEBHOOK_SECRET;
  if (!expected) {
    return NextResponse.json(
      { error: "Webhook not configured (KARTRA_WEBHOOK_SECRET unset)." },
      { status: 503 },
    );
  }

  const payload = await parseBody(req);
  const provided =
    req.headers.get("x-kartra-secret") ??
    str(payload.secret) ??
    str(payload.webhook_secret);
  if (provided !== expected) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const email = firstEmail(payload);
  if (!email) {
    return NextResponse.json({ error: "No email in payload." }, { status: 400 });
  }

  const plan0 = planName(payload);

  // An analysis is NOT a membership. Kartra fires the same purchase webhook for
  // both, so without this branch buying a $324.50 analysis would hand out a
  // free Elite membership — the same trap the Stripe webhook guards against.
  if (looksLikeAnalysis(plan0)) {
    const result = await grantAnalysisFromKartra({
      email,
      productName: plan0 ?? null,
      credits: creditsForKartraProduct(plan0),
      reference:
        str(payload.transaction_id) ??
        str(payload.order_id) ??
        str(payload.id) ??
        null,
      amountCents: null,
    });
    return NextResponse.json({ ok: true, kind: "analysis", ...result });
  }

  // Default action is an Elite upgrade; allow an explicit downgrade on cancel.
  const action = (str(payload.action) ?? str(payload.tier) ?? "").toLowerCase();
  const tier: MemberTier =
    /cancel|refund|free|down/.test(action) ? "free_vip" : "elite_vip";

  const plan = plan0;
  // Prefer a real date from Kartra; otherwise derive it from the plan's term.
  // Every successful rebill re-posts here and pushes the expiry forward.
  const expiresAt = membershipExpiry(plan, nextBillDate(payload));

  try {
    const result = await setMemberTierByEmail(email, tier, { plan, expiresAt });
    // created === true means no registered member owned this email — usually
    // they paid under a different address. The row is flagged
    // (membership_unmatched) so it can be merged; say so in the response too.
    return NextResponse.json({
      ok: true,
      tier,
      plan: plan ?? null,
      expiresAt,
      created: result.created,
      unmatched: result.created,
    });
  } catch (e) {
    const msg = e instanceof SignupError ? e.message : "Upgrade failed.";
    const status = e instanceof SignupError && e.code === "config" ? 503 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

// ---------------------------------------------------------------------------
async function parseBody(req: Request): Promise<Record<string, unknown>> {
  const type = req.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      return (await req.json()) as Record<string, unknown>;
    }
    if (
      type.includes("application/x-www-form-urlencoded") ||
      type.includes("multipart/form-data")
    ) {
      const form = await req.formData();
      const obj: Record<string, unknown> = {};
      form.forEach((v, k) => (obj[k] = typeof v === "string" ? v : ""));
      return obj;
    }
    // Fallback: try JSON, then form.
    const text = await req.text();
    try {
      return JSON.parse(text);
    } catch {
      return Object.fromEntries(new URLSearchParams(text));
    }
  } catch {
    return {};
  }
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

/**
 * When the paid period ends, if Kartra tells us. This is the source of truth —
 * deriving from the plan term is only the fallback.
 */
function nextBillDate(p: Record<string, unknown>): string | undefined {
  const keys = [
    "next_bill_date",
    "next_billing_date",
    "next_payment_date",
    "rebill_date",
    "expires_at",
    "expiry_date",
    "end_date",
    "period_end",
  ];
  for (const k of keys) {
    const v = str(p[k]);
    if (v && !Number.isNaN(new Date(v).getTime())) return v;
  }
  return undefined;
}

/**
 * Which plan was bought (Basic / Pro / Premium). Kartra names this field
 * differently depending on how the automation is configured, so check the
 * usual suspects. Used for display and for gating Pro/Premium extras later —
 * access itself is still governed by the elite_vip role.
 */
function planName(p: Record<string, unknown>): string | undefined {
  const keys = [
    "plan",
    "plan_name",
    "product",
    "product_name",
    "item_name",
    "membership",
    "membership_name",
    "tier_name",
  ];
  for (const k of keys) {
    const v = str(p[k]);
    if (v) return v;
  }
  const product = p.product;
  if (product && typeof product === "object") {
    const v = str((product as Record<string, unknown>).name);
    if (v) return v;
  }
  return undefined;
}

// Look for the buyer's email under the keys Kartra (and friends) commonly use.
function firstEmail(p: Record<string, unknown>): string | undefined {
  const keys = ["email", "lead_email", "lead[email]", "customer_email", "buyer_email"];
  for (const k of keys) {
    const v = str(p[k]);
    if (v && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return v.toLowerCase();
  }
  // Nested lead object ({ lead: { email } }).
  const lead = p.lead;
  if (lead && typeof lead === "object") {
    const v = str((lead as Record<string, unknown>).email);
    if (v) return v.toLowerCase();
  }
  return undefined;
}
