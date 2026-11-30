import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripeClient, subscriptionPeriodEnd, type AnalysisKind } from "@/lib/stripe";
import { isNonRenewingPlanName } from "@/lib/stripe";
import { creditsExpireAt, analysisEliteGrantExpiry } from "@/lib/stripe";
import {
  setMemberTierById,
  setMemberTierByEmail,
  memberIdByStripeCustomer,
} from "@/lib/provision";
import {
  recordPurchase,
  consumeCredit,
  eventAlreadyHandled,
  markEventHandled,
} from "@/lib/entitlements";
import { createAdminClient } from "@/lib/supabase/admin";
import { resourcesForPlan } from "@/lib/resources";
import { sendEmail, planResourcesEmail } from "@/lib/email";
import { generatePropertyReport } from "@/trigger/generate_property_report";
import { upsertReport } from "@/lib/data/repository";
import type { Property } from "@/lib/types";

// Stripe signs the RAW body. Next must not parse it first.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe webhook.
 *
 * Refuses everything when STRIPE_WEBHOOK_SECRET is unset — same rule as the
 * Kartra route. An upgrade endpoint that trusts its caller is an open door.
 *
 * TWO THINGS THIS HANDLER MUST GET RIGHT, because the same events carry both
 * product types:
 *   • `checkout.session.completed` fires for analyses AND memberships. Granting
 *     elite_vip unconditionally would hand a free membership to anyone who
 *     bought a $324.50 analysis. We branch on metadata.purchase_kind first.
 *   • `charge.refunded` likewise. Refunding an ANALYSIS must not cancel a
 *     membership the member is still paying for.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Webhook not configured (STRIPE_WEBHOOK_SECRET unset)." },
      { status: 503 },
    );
  }
  const stripe = stripeClient();
  if (!stripe) {
    return NextResponse.json({ error: "Stripe not configured." }, { status: 503 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "No signature" }, { status: 400 });

  // .text(), never .json() — a parsed body fails signature verification.
  const raw = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature, secret);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "bad signature";
    console.warn(`[stripe] signature verification failed: ${msg}`);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Stripe retries and redelivers; replaying must change nothing.
  if (await eventAlreadyHandled(event.id)) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  try {
    await handle(event, stripe);
    await markEventHandled(event.id, event.type);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "handler failed";
    console.error(`[stripe] ${event.type} (${event.id}) failed: ${msg}`);
    // Not recorded as handled — let Stripe retry.
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

// ---------------------------------------------------------------------------

async function handle(event: Stripe.Event, stripe: Stripe): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed":
      return onCheckoutCompleted(event.data.object as Stripe.Checkout.Session, stripe);

    case "invoice.paid":
      return onInvoicePaid(event.data.object as Stripe.Invoice, stripe);

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      // Stripe retries for about two weeks before giving up. Access stays.
      console.warn(
        `[stripe] payment failed for ${invoice.customer_email ?? invoice.customer} ` +
          `(invoice ${invoice.id}) — not revoking; Stripe will retry.`,
      );
      return;
    }

    case "customer.subscription.updated": {
      let sub = event.data.object as Stripe.Subscription;
      // A pending cancellation is not a cancellation — they keep access to the
      // end of the period they've paid for. Only refresh the expiry here.
      const id = await memberFor(sub.metadata, sub.customer);
      if (!id) return;
      const plan = planFromSubscription(sub);
      if (await isSupersededSubscription(id, sub, plan)) {
        console.log(
          `[stripe] ignoring ${sub.id} (${plan}) — winding down, member is on something else`,
        );
        return;
      }
      // Switching to Premium inside Stripe's billing portal never touches our
      // checkout, so this is the only place that can stop it renewing.
      sub = await enforceNonRenewal(stripe, sub, plan);
      await setMemberTierById(
        id,
        "elite_vip",
        { plan, expiresAt: subscriptionPeriodEnd(sub) },
        { source: "stripe", subscriptionId: sub.id },
      );
      // An upgrade made inside Stripe's portal still earns the documents.
      await emailPlanResources(id, plan, null);
      return;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const id = await memberFor(sub.metadata, sub.customer);
      if (!id) return;
      // The end of a plan they have already moved off is not the end of their
      // membership. Someone who upgrades to Premium keeps a Basic subscription
      // running out its last paid month; when that finally expires, this event
      // arrives and used to take their Premium away with it.
      if (await isSupersededSubscription(id, sub, planFromSubscription(sub))) {
        console.log(`[stripe] ${sub.id} ended, but the member is on another plan — keeping it`);
        return;
      }
      await setMemberTierById(id, "free_vip", { plan: null, expiresAt: null });
      return;
    }

    case "charge.refunded":
      return onRefund(event.data.object as Stripe.Charge, stripe);

    default:
      return;
  }
}

// --- checkout ---------------------------------------------------------------

async function onCheckoutCompleted(
  session: Stripe.Checkout.Session,
  stripe: Stripe,
): Promise<void> {
  const meta = session.metadata ?? {};
  const userId =
    (meta.supabase_user_id as string) || (session.client_reference_id ?? "") || "";
  const email = session.customer_details?.email ?? session.customer_email ?? null;
  const customerId = typeof session.customer === "string" ? session.customer : null;

  // THE BRANCH THAT MATTERS: an analysis is not a membership.
  if (meta.purchase_kind === "analysis") {
    await grantAnalysis(session, userId, email, customerId);
    return;
  }

  // --- Membership ----------------------------------------------------------
  const plan = (meta.plan_name as string) || null;
  let expiresAt: string | null = null;
  let subscriptionId: string | null = null;

  if (session.mode === "subscription" && session.subscription) {
    subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : session.subscription.id;
    let sub: Stripe.Subscription = await stripe.subscriptions.retrieve(subscriptionId);

    // Premium bills once and stops. Stopping it now, rather than three years
    // from now, means nobody has to remember.
    sub = await enforceNonRenewal(stripe, sub, plan);
    expiresAt = subscriptionPeriodEnd(sub);
  } else {
    // Premium: a single payment for three years, with no subscription to read.
    const d = new Date();
    d.setMonth(d.getMonth() + 36);
    expiresAt = d.toISOString();
  }

  if (userId) {
    await setMemberTierById(
      userId,
      "elite_vip",
      { plan, expiresAt },
      { source: "stripe", customerId, subscriptionId },
    );
    await emailPlanResources(userId, plan, email);
  } else if (email) {
    // Fallback only — a Stripe session should always carry the id.
    console.warn(`[stripe] no user id on session ${session.id}; matching on ${email}`);
    await setMemberTierByEmail(email, "elite_vip", { plan, expiresAt });
  }

  // LAST, and deliberately so. Upgrading starts the new plan beside whatever
  // they were on before; left alone, both would bill. But winding the old one
  // down fires customer.subscription.updated carrying the OLD plan, and if the
  // new plan is not on record by the time that arrives, it overwrites it.
  await cancelActiveSubscriptions(stripe, customerId, session.id, subscriptionId);
}

/**
 * Email the documents a member has become entitled to.
 *
 * Driven by what they have ALREADY been sent, not by their previous plan.
 * A single purchase raises several events — invoice.paid lands a second or two
 * before checkout.session.completed — so any handler comparing against the
 * stored plan finds it already updated by the other and stays silent. That is
 * exactly what happened on the first end-to-end run: plan written, no email.
 *
 * So every handler calls this, and audit_log decides. The claim row is written
 * BEFORE the send, so two events arriving together cannot both mail; it is
 * removed again if the send fails, so a transient Resend outage does not cost
 * the member their documents.
 *
 * Best-effort throughout: the membership is granted by this point, and a mail
 * failure must not make Stripe retry the whole event.
 */
async function emailPlanResources(
  userId: string,
  plan: string | null,
  fallbackEmail: string | null,
): Promise<void> {
  try {
    const unlocked = resourcesForPlan(plan).filter((r) => r.unlocked);
    if (unlocked.length === 0) return;

    const admin = createAdminClient();
    if (!admin) return;

    // What they have had before.
    const { data: sentRows } = await admin
      .from("audit_log")
      .select("detail")
      .eq("entity", "member")
      .eq("entity_id", userId)
      .eq("action", "resources_emailed");
    const alreadySent = new Set<string>(
      (sentRows ?? []).flatMap(
        (row) => ((row.detail as { slugs?: string[] })?.slugs ?? []) as string[],
      ),
    );

    // Whether to send is decided by what is NEW; what the email LISTS is the
    // whole entitlement. Upgrading Pro -> Premium otherwise produces a mail
    // headed "your documents are ready" showing two of the three they have,
    // and the member goes looking for the missing one.
    const fresh = unlocked.filter((r) => !alreadySent.has(r.slug));
    if (fresh.length === 0) return;

    // Claim first, so a simultaneous event finds them already sent.
    const { data: claim } = await admin
      .from("audit_log")
      .insert({
        entity: "member",
        entity_id: userId,
        action: "resources_emailed",
        actor_id: userId,
        detail: { plan, slugs: unlocked.map((r) => r.slug) },
      })
      .select("id")
      .single();

    try {
      const { data: profile } = await admin
        .from("user_profiles")
        .select("first_name")
        .eq("id", userId)
        .maybeSingle();
      const { data: account } = await admin.auth.admin.getUserById(userId);
      const to = account?.user?.email ?? fallbackEmail;
      if (!to) throw new Error("no address on file");

      await sendEmail({
        to,
        ...planResourcesEmail({
          recipientName: (profile?.first_name as string) ?? null,
          plan: plan ?? "",
          resources: unlocked,
        }),
      });
      console.log(
        `[stripe] emailed ${unlocked.length} ${plan} document(s) ` +
          `(${fresh.length} new) to ${to}`,
      );
    } catch (e) {
      // Release the claim so the next event — or a retry — can try again.
      if (claim?.id) await admin.from("audit_log").delete().eq("id", claim.id);
      throw e;
    }
  } catch (e) {
    console.error(
      `[stripe] could not email plan documents to ${userId}: ` +
        `${e instanceof Error ? e.message : e}`,
    );
  }
}

/**
 * Is this subscription event about a plan the member has already left behind?
 *
 * Buying Premium winds the old Basic or Pro subscription down, and that update
 * comes straight back to us as `customer.subscription.updated` — carrying the
 * OLD price. Acting on it rewrites the member from Premium to Basic seconds
 * after they paid $1,190, and shortens their expiry to the old period end.
 *
 * A subscription that is set to stop and does not name the plan we hold for
 * them is on its way out: it can still refresh nothing, and we leave the
 * record alone. A member cancelling the plan they are actually on still names
 * that plan, so their expiry keeps updating as before.
 */
async function isSupersededSubscription(
  userId: string,
  sub: Stripe.Subscription,
  plan: string | null,
): Promise<boolean> {
  // While it is still running, only a subscription set to stop can be the
  // outgoing one. Once it is gone, that flag is no longer meaningful, so a
  // deleted subscription is judged on its plan alone.
  if (sub.status !== "canceled" && !sub.cancel_at_period_end) return false;
  const admin = createAdminClient();
  if (!admin) return false;
  const { data } = await admin
    .from("user_profiles")
    .select("membership_plan")
    .eq("id", userId)
    .maybeSingle();
  const held = (data?.membership_plan as string) ?? null;
  return Boolean(held && plan && held.trim() !== plan.trim());
}

/**
 * Hold a non-renewing plan to a single billing period.
 *
 * Premium is sold as one payment covering three years, but Stripe's billing
 * portal can only offer RECURRING prices, so it has to BE a 3-yearly price to
 * be selectable at all. Flagging it to cancel at the end of its first period,
 * the moment it starts, gives both: it appears in "Update your subscription",
 * raises a proper invoice, and is never charged twice.
 *
 * Idempotent — the update it makes fires another subscription.updated event,
 * which lands back here.
 */
async function enforceNonRenewal(
  stripe: Stripe,
  sub: Stripe.Subscription,
  plan: string | null,
): Promise<Stripe.Subscription> {
  if (!isNonRenewingPlanName(plan) || sub.cancel_at_period_end) return sub;
  try {
    const updated = await stripe.subscriptions.update(sub.id, {
      cancel_at_period_end: true,
    });
    console.log(`[stripe] ${sub.id} (${plan}) set not to renew`);
    return updated;
  } catch (e) {
    // Worth shouting about: silently failing here means an unwanted charge,
    // but three years away, long after any log would be read.
    console.error(
      `[stripe] COULD NOT STOP ${sub.id} (${plan}) FROM RENEWING: ` +
        `${e instanceof Error ? e.message : e}`,
    );
    return sub;
  }
}

/**
 * Wind down any live subscription for this customer at the end of its paid
 * period. Used when a one-off plan supersedes a recurring one.
 */
async function cancelActiveSubscriptions(
  stripe: Stripe,
  customerId: string | null,
  sessionId: string,
  keep: string | null,
): Promise<void> {
  if (!customerId) return;
  try {
    const subs = await stripe.subscriptions.list({ customer: customerId, status: "active" });
    for (const sub of subs.data) {
      if (sub.id === keep) continue;
      if (sub.cancel_at_period_end) continue;
      await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
      console.log(`[stripe] ${sub.id} set to end at period end after ${sessionId}`);
    }
  } catch (e) {
    // Never fail the purchase over this — it is billing tidy-up, and a member
    // who is charged twice can be refunded, whereas a 500 here loses the grant.
    console.error(
      `[stripe] could not wind down subscriptions for ${customerId}: ${e instanceof Error ? e.message : e}`,
    );
  }
}

/**
 * A paid analysis: record the purchase, spend one credit on the property they
 * chose, lift them to Elite, and start the report.
 */
async function grantAnalysis(
  session: Stripe.Checkout.Session,
  userId: string,
  email: string | null,
  customerId: string | null,
): Promise<void> {
  if (!userId) {
    console.error(
      `[stripe] analysis session ${session.id} has no supabase user id — ` +
        `cannot grant access. Paying email: ${email ?? "unknown"}.`,
    );
    return;
  }

  const meta = session.metadata ?? {};
  const kind: AnalysisKind = meta.analysis_kind === "pack" ? "pack" : "single";
  const credits = Number(meta.analysis_credits) || (kind === "pack" ? 3 : 1);

  const purchase = await recordPurchase({
    userId,
    kind,
    credits,
    sessionId: session.id,
    paymentRef:
      typeof session.payment_intent === "string" ? session.payment_intent : null,
    amountCents: session.amount_total ?? null,
    currency: session.currency ?? "aud",
    // Only a pack leaves credits over, so only a pack needs a deadline.
    expiresAt: kind === "pack" ? creditsExpireAt() : null,
  });
  if (purchase?.alreadyRecorded) return;

  // Buying an analysis lifts a free member to Elite (Ilong, 2026-09-17).
  await setMemberTierById(
    userId,
    "elite_vip",
    { plan: "Analysis", expiresAt: analysisEliteGrantExpiry() },
    { source: "stripe", customerId },
  );

  // Spend one credit on the property they selected before paying.
  const propertyId = meta.property_id as string | undefined;
  if (!propertyId) return;

  await consumeCredit(userId, propertyId);

  // Already researched for someone else? They still paid full price (Mish's
  // call) — but we don't pay to research it twice. Hand it over as it is.
  if (await reportIsComplete(propertyId)) return;

  const property = await propertyById(propertyId);
  if (!property) return;

  if (process.env.TRIGGER_SECRET_KEY) {
    await upsertReport(property.id, { status: "generating" }, userId);
    await generatePropertyReport.trigger({
      property,
      propertyCode: property.internal_code,
      recipientEmail: email,
      recipientName: null,
      requestedById: userId,
    });
  }
}

// --- renewals ---------------------------------------------------------------

async function onInvoicePaid(invoice: Stripe.Invoice, stripe: Stripe): Promise<void> {
  const subId = subscriptionIdOf(invoice);
  if (!subId) return; // one-off payment; checkout.session.completed covered it

  const sub = await stripe.subscriptions.retrieve(subId);
  const id = await memberFor(sub.metadata, sub.customer);
  if (!id) return;

  const plan = planFromSubscription(sub);
  if (await isSupersededSubscription(id, sub, plan)) {
    console.log(`[stripe] ignoring invoice for ${sub.id} (${plan}) — plan superseded`);
    return;
  }

  // This is what finally settles the ⚠️ in membership.ts: Stripe fires on every
  // successful rebill and carries a real period end, so the expiry no longer
  // has to be guessed from the plan's name.
  await setMemberTierById(
    id,
    "elite_vip",
    { plan, expiresAt: subscriptionPeriodEnd(sub) },
    { source: "stripe", subscriptionId: sub.id },
  );
  // Also here: this is often the first event of a purchase to land, and for a
  // subscription created outside Checkout it is the only one.
  await emailPlanResources(id, plan, invoice.customer_email ?? null);
}

// --- refunds ----------------------------------------------------------------

/**
 * Refunds. A refunded ANALYSIS revokes the analysis, never the membership —
 * the member may still be paying for Elite separately.
 */
async function onRefund(charge: Stripe.Charge, stripe: Stripe): Promise<void> {
  const intentId =
    typeof charge.payment_intent === "string" ? charge.payment_intent : null;

  // Find the checkout session behind this charge so we can see what was bought.
  let session: Stripe.Checkout.Session | null = null;
  if (intentId) {
    const found = await stripe.checkout.sessions.list({ payment_intent: intentId, limit: 1 });
    session = found.data[0] ?? null;
  }

  const meta = session?.metadata ?? {};
  const userId =
    (meta.supabase_user_id as string) ||
    session?.client_reference_id ||
    (typeof charge.customer === "string"
      ? await memberIdByStripeCustomer(charge.customer)
      : null) ||
    null;
  if (!userId) {
    console.warn(`[stripe] refund ${charge.id}: no member matched; nothing changed.`);
    return;
  }

  if (meta.purchase_kind === "analysis") {
    await revokeAnalysis(userId, session?.id ?? null);
    console.warn(`[stripe] refunded analysis for ${userId} — membership untouched.`);
    return;
  }

  await setMemberTierById(userId, "free_vip", { plan: null, expiresAt: null });
}

/** Remove the credits and property access bought by a refunded session. */
async function revokeAnalysis(userId: string, sessionId: string | null): Promise<void> {
  const admin = createAdminClient();
  if (!admin || !sessionId) return;

  const { data: purchase } = await admin
    .from("analysis_purchases")
    .select("id")
    .eq("stripe_session_id", sessionId)
    .maybeSingle();
  if (!purchase) return;

  await admin.from("analysis_entitlements").delete().eq("purchase_id", purchase.id);
  await admin.from("analysis_purchases").delete().eq("id", purchase.id);
}

// --- helpers ----------------------------------------------------------------

function subscriptionIdOf(invoice: Stripe.Invoice): string | null {
  const direct = (invoice as unknown as { subscription?: string | { id: string } })
    .subscription;
  if (typeof direct === "string") return direct;
  if (direct && typeof direct === "object") return direct.id;
  // Newer shapes hang it off the line item instead.
  const line = invoice.lines?.data?.[0] as unknown as {
    subscription?: string | { id: string };
  } | undefined;
  const fromLine = line?.subscription;
  if (typeof fromLine === "string") return fromLine;
  if (fromLine && typeof fromLine === "object") return fromLine.id;
  return null;
}

/**
 * Which plan a subscription is currently on.
 *
 * The PRICE is the source of truth, not the subscription metadata. We stamp
 * plan_name onto the subscription at checkout and it is never rewritten, so
 * after an upgrade it still reads "Basic" while the member is paying for Pro.
 * Reading it first meant a plan change was billed correctly and labelled
 * wrongly — everywhere, including the tier the portal thinks they hold.
 */
function planFromSubscription(sub: Stripe.Subscription): string | null {
  const price = sub.items?.data?.[0]?.price;

  const fromPrice = price?.metadata?.plan_name;
  if (typeof fromPrice === "string" && fromPrice.trim()) return fromPrice.trim();

  // Prices created without metadata still name their product.
  const product = price?.product;
  if (product && typeof product !== "string" && !("deleted" in product)) {
    const fromProduct = product.metadata?.plan_name ?? product.name;
    if (typeof fromProduct === "string" && fromProduct.trim()) return fromProduct.trim();
  }

  // Last resort: what it was at checkout.
  const fromMeta = sub.metadata?.plan_name;
  return typeof fromMeta === "string" && fromMeta.trim() ? fromMeta.trim() : null;
}

/**
 * Property and report reads for this route go through the SERVICE-ROLE client.
 * The repository's versions use the cookie-scoped server client, which returns
 * nothing here: a Stripe webhook carries no session, so RLS hides every row and
 * the grant silently does nothing.
 */
async function propertyById(id: string): Promise<Property | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.from("properties").select("*").eq("id", id).maybeSingle();
  return (data as Property) ?? null;
}

async function reportIsComplete(propertyId: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data } = await admin
    .from("property_reports")
    .select("status")
    .eq("property_id", propertyId)
    .maybeSingle();
  return data?.status === "complete";
}

/** The member behind an event: metadata first, then the Stripe customer id. */
async function memberFor(
  metadata: Stripe.Metadata | null | undefined,
  customer: string | Stripe.Customer | Stripe.DeletedCustomer | null,
): Promise<string | null> {
  const fromMeta = metadata?.supabase_user_id;
  if (typeof fromMeta === "string" && fromMeta) return fromMeta;
  const customerId = typeof customer === "string" ? customer : customer?.id;
  return customerId ? memberIdByStripeCustomer(customerId) : null;
}
