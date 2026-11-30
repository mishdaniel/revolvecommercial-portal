// ============================================================================
// Granting a paid analysis when the payment came through KARTRA — server only.
//
// Stripe hands us the property id in the session metadata. Kartra cannot: its
// checkout URL is the same for every buyer. So the portal records the member's
// selection first (analysis_intents, written by /api/analysis/intent), and this
// matches the payment back to it by email.
//
// Deliberately forgiving in one direction and strict in another:
//   • if no intent matches, we still grant the credits — they paid, so they must
//     not be left with nothing — and log loudly so it can be sorted by hand;
//   • we never guess a property. A credit with no property just sits in their
//     balance, spendable on whichever one they open next.
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import { setMemberTierById, setMemberTierByEmail } from "@/lib/provision";
import { recordPurchase, consumeCredit } from "@/lib/entitlements";
import { creditsExpireAt, analysisEliteGrantExpiry } from "@/lib/stripe";
import { upsertReport } from "@/lib/data/repository";
import { generatePropertyReport } from "@/trigger/generate_property_report";
import type { Property } from "@/lib/types";

export interface KartraAnalysisResult {
  granted: boolean;
  credits: number;
  matchedProperty: string | null;
  unmatched: boolean;
}

export async function grantAnalysisFromKartra(opts: {
  email: string;
  productName: string | null;
  credits: number;
  reference: string | null;
  amountCents: number | null;
}): Promise<KartraAnalysisResult> {
  const admin = createAdminClient();
  if (!admin) throw new Error("Server not configured (no service role key).");

  const email = opts.email.trim().toLowerCase();

  // Find the member. If they paid before joining, create the account at Elite
  // rather than dropping the payment on the floor.
  const userId = await memberIdByEmail(admin, email);
  if (!userId) {
    console.warn(
      `[kartra] analysis paid by ${email} with no portal account — creating one.`,
    );
    await setMemberTierByEmail(email, "elite_vip", {
      plan: "Analysis",
      expiresAt: analysisEliteGrantExpiry(),
    });
    const created = await memberIdByEmail(admin, email);
    if (!created) return { granted: false, credits: 0, matchedProperty: null, unmatched: true };
    return finish(created, null);
  }

  // The property they chose on their way out to Kartra.
  const { data: intent } = await admin
    .from("analysis_intents")
    .select("id, property_id, kind")
    .eq("user_id", userId)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (intent) {
    await admin
      .from("analysis_intents")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", intent.id);
  } else {
    console.warn(
      `[kartra] analysis paid by ${email} with no recorded property selection — ` +
        `granting ${opts.credits} credit(s) to spend on any property.`,
    );
  }

  return finish(userId, (intent?.property_id as string) ?? null);

  async function finish(id: string, propertyId: string | null) {
    // Idempotency: Kartra can resend. A reference we've already banked is a no-op.
    if (opts.reference) {
      const { data: seen } = await admin!
        .from("analysis_purchases")
        .select("id")
        .eq("stripe_session_id", `kartra:${opts.reference}`)
        .maybeSingle();
      if (seen) {
        return {
          granted: true,
          credits: 0,
          matchedProperty: propertyId,
          unmatched: false,
        };
      }
    }

    await recordPurchase({
      userId: id,
      kind: opts.credits > 1 ? "pack" : "single",
      credits: opts.credits,
      // Namespaced so a Kartra reference can never collide with a Stripe session.
      sessionId: `kartra:${opts.reference ?? `${id}:${Date.now()}`}`,
      paymentRef: opts.reference,
      amountCents: opts.amountCents,
      currency: "aud",
      expiresAt: opts.credits > 1 ? creditsExpireAt() : null,
    });

    // Buying an analysis lifts a free member to Elite (Ilong, 2026-09-17).
    await setMemberTierById(id, "elite_vip", {
      plan: "Analysis",
      expiresAt: analysisEliteGrantExpiry(),
    });

    if (!propertyId) {
      return { granted: true, credits: opts.credits, matchedProperty: null, unmatched: true };
    }

    await consumeCredit(id, propertyId);
    await startReport(admin!, propertyId, id, email);

    return { granted: true, credits: opts.credits, matchedProperty: propertyId, unmatched: false };
  }
}

// ---------------------------------------------------------------------------

async function memberIdByEmail(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  email: string,
): Promise<string | null> {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const users = data?.users ?? [];
    if (error || users.length === 0) break;
    const match = users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (match) return match.id;
    if (users.length < 200) break;
  }
  return null;
}

/** Start the report, unless one is already finished for this property. */
async function startReport(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  propertyId: string,
  userId: string,
  email: string,
): Promise<void> {
  const { data: existing } = await admin
    .from("property_reports")
    .select("status")
    .eq("property_id", propertyId)
    .maybeSingle();
  // Already researched for someone else: they still paid full price (Mish's
  // call), we just don't pay to research it twice.
  if (existing?.status === "complete") return;

  if (!process.env.TRIGGER_SECRET_KEY) return;

  const { data: property } = await admin
    .from("properties")
    .select("*")
    .eq("id", propertyId)
    .maybeSingle();
  if (!property) return;

  await upsertReport(propertyId, { status: "generating" }, userId);
  await generatePropertyReport.trigger({
    property: property as Property,
    propertyCode: (property as Property).internal_code,
    recipientEmail: email,
    recipientName: null,
    requestedById: userId,
  });
}
