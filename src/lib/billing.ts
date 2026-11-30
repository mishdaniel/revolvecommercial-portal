// ============================================================================
// Everything the member's billing page needs — SERVER ONLY.
//
// Pulls the portal's own record (plan, expiry, credits) and, where there is a
// Stripe customer, the live subscription and invoice history. Stripe is the
// source of truth for anything about the subscription itself: whether it is
// set to cancel, when the period ends, what was actually charged.
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";
import { stripeClient, isNonRenewingPlanName } from "@/lib/stripe";
import { creditBalance } from "@/lib/entitlements";

export interface Invoice {
  id: string;
  number: string | null;
  date: string;
  amountCents: number;
  currency: string;
  status: string;
  pdfUrl: string | null;
}

export interface BillingSummary {
  plan: string | null;
  /** Portal's record of when access ends. */
  expiresAt: string | null;
  billingSource: string | null;
  /** True when there is a Stripe customer we can act on. */
  manageable: boolean;
  /**
   * True when the member has bought one-off Premium and an older Basic/Pro
   * subscription is still running out its paid period. The subscription is on
   * its way out and must not be presented as what they are on.
   */
  supersededSubscription: boolean;
  /**
   * True for a plan that bills once and stops — Premium. Its subscription is
   * flagged to cancel from the moment it is bought, which is normal rather
   * than a cancellation the member asked for, and must not be offered back to
   * them as something to "resume".
   */
  nonRenewing: boolean;
  /** A live Stripe subscription, when one exists (Premium is a one-off). */
  subscription: {
    id: string;
    status: string;
    /** Set when the member has cancelled but still has paid time left. */
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
    amountCents: number | null;
    currency: string;
    interval: string | null;
  } | null;
  credits: { remaining: number; expiresAt: string | null };
  invoices: Invoice[];
}

export async function getBillingSummary(userId: string): Promise<BillingSummary> {
  const admin = createAdminClient();
  const { data } = admin
    ? await admin
        .from("user_profiles")
        .select(
          "membership_plan, membership_expires_at, billing_source, stripe_customer_id, stripe_subscription_id",
        )
        .eq("id", userId)
        .maybeSingle()
    : { data: null };

  const customerId = (data?.stripe_customer_id as string) ?? null;
  const summary: BillingSummary = {
    plan: (data?.membership_plan as string) ?? null,
    expiresAt: (data?.membership_expires_at as string) ?? null,
    billingSource: (data?.billing_source as string) ?? null,
    manageable: Boolean(customerId),
    supersededSubscription: false,
    nonRenewing: false,
    subscription: null,
    credits: await creditBalance(userId),
    invoices: [],
  };

  const stripe = stripeClient();
  if (!stripe || !customerId) return summary;

  // Neither lookup may blank the page: the portal's own record is still worth
  // showing, so each falls back to it rather than throwing.
  try {
    const subs = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 10,
    });
    // Upgrading leaves the old subscription running out its paid period beside
    // the new one, so "the first active row" is not good enough — it may be the
    // one on its way out. Prefer a subscription that is still renewing, and
    // fall back to the most recently created.
    const usable = subs.data
      .filter((s) => ["active", "trialing", "past_due", "unpaid"].includes(s.status))
      .sort((a, b) => b.created - a.created);
    const live = usable.find((s) => !s.cancel_at_period_end) ?? usable[0];
    if (live) {
      const item = live.items.data[0];
      const periodEnd =
        (item as unknown as { current_period_end?: number }).current_period_end ??
        (live as unknown as { current_period_end?: number }).current_period_end ??
        null;
      // The live price is what they are actually paying for. Our stored plan
      // name can lag — it is written by a webhook, and a missed or delayed
      // one would leave the page confidently naming the wrong plan.
      // price.metadata comes back without expanding anything, which is just
      // as well — expanding through to the product exceeds Stripe's four-level
      // limit and 400s the entire call.
      const livePlan = item?.price?.metadata?.plan_name;

      // ...unless they have since bought Premium outright. Premium is a single
      // payment with no subscription of its own, so the only subscription on
      // the account is the Basic or Pro one it replaced, winding down to the
      // end of the period they already paid for. Reading the live price there
      // would tell a Premium member they are on Pro.
      const premiumOneOff =
        summary.plan === "Premium" &&
        live.cancel_at_period_end &&
        !isNonRenewingPlanName(livePlan);
      summary.supersededSubscription = premiumOneOff;

      if (!premiumOneOff && typeof livePlan === "string" && livePlan.trim()) {
        summary.plan = livePlan.trim();
      }

      summary.nonRenewing = isNonRenewingPlanName(summary.plan);

      summary.subscription = {
        id: live.id,
        status: live.status,
        cancelAtPeriodEnd: live.cancel_at_period_end,
        currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
        amountCents: item?.price?.unit_amount ?? null,
        currency: (item?.price?.currency ?? "aud").toUpperCase(),
        interval: item?.price?.recurring?.interval ?? null,
      };
    }
  } catch (e) {
    console.warn(
      `[billing] subscription lookup failed for ${customerId}: ${e instanceof Error ? e.message : e}`,
    );
  }

  // Separate from the subscription read on purpose: one failing should not
  // silently empty the other, which is exactly what hid a paid invoice.
  try {
    const invoices = await stripe.invoices.list({ customer: customerId, limit: 12 });
    summary.invoices = invoices.data.map((inv) => ({
      id: inv.id ?? "",
      number: inv.number ?? null,
      date: new Date((inv.created ?? 0) * 1000).toISOString(),
      amountCents: inv.amount_paid || inv.amount_due || 0,
      currency: (inv.currency ?? "aud").toUpperCase(),
      status: inv.status ?? "unknown",
      pdfUrl: inv.invoice_pdf ?? inv.hosted_invoice_url ?? null,
    }));
  } catch (e) {
    console.warn(
      `[billing] invoice lookup failed for ${customerId}: ${e instanceof Error ? e.message : e}`,
    );
  }

  return summary;
}
