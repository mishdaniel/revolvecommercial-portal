// ============================================================================
// Stripe — SERVER ONLY.
//
// Payment moved off Kartra on Mish's instruction ("it's my own Stripe account
// … we'll just pull the Stripe straight into the portal"). Kartra stays live in
// parallel until existing subscriptions lapse, and stays as the email platform
// regardless — see src/lib/kartra.ts.
//
// Nothing here throws at import time: with no keys configured the portal still
// builds and runs (demo mode, local dev), and the routes return 503.
// ============================================================================

import Stripe from "stripe";

export type AnalysisKind = "single" | "pack";
export type ElitePlanKey = "basic" | "pro" | "premium";

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

let client: Stripe | null = null;

export function stripeClient(): Stripe | null {
  if (!stripeConfigured()) return null;
  if (!client) {
    client = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      // Left unpinned: the SDK sends the version it was built against, which
      // keeps the object shapes it types. `subscriptionPeriodEnd()` reads both
      // the old and new location for the period end regardless.
      appInfo: { name: "Revolve Commercial portal" },
    });
  }
  return client;
}

// --- Price catalogue --------------------------------------------------------
// Set up by Jan in test mode. Each Stripe price also carries
// metadata.plan_name (Basic/Pro/Premium/Analysis1/Analysis3), which is what the
// webhook reads — we never string-match a product title.

export const PRICE = {
  basic: () => process.env.STRIPE_PRICE_BASIC_MONTHLY,
  pro: () => process.env.STRIPE_PRICE_PRO_ANNUAL,
  premium: () => process.env.STRIPE_PRICE_PREMIUM_3YEAR,
  analysisSingle: () => process.env.STRIPE_PRICE_ANALYSIS_SINGLE,
  analysisPack: () => process.env.STRIPE_PRICE_ANALYSIS_3PACK,
};

/** Elite members are promised a discount; the price id is optional until Mish sets one. */
export const ELITE_PRICE = {
  analysisSingle: () => process.env.STRIPE_PRICE_ANALYSIS_SINGLE_ELITE,
  analysisPack: () => process.env.STRIPE_PRICE_ANALYSIS_3PACK_ELITE,
};

export function elitePlanPrice(key: ElitePlanKey): string | undefined {
  return { basic: PRICE.basic(), pro: PRICE.pro(), premium: PRICE.premium() }[key];
}

/**
 * Premium is a single payment for three years, not a subscription — Mish's
 * decision, and it holds.
 *
 * The cost of that, which no code can work around: Stripe's billing portal
 * lists only RECURRING prices under "Update your subscription", so Premium
 * cannot appear there. Members reach it from the "Go Premium" button on our
 * own billing page instead. (A one-off also raises no invoice by default —
 * that part IS fixed, by asking Checkout for one. See the checkout route.)
 */
export function isSubscriptionPlan(key: ElitePlanKey): boolean {
  return key === "basic" || key === "pro";
}

/**
 * Plans that bill once and then stop.
 *
 * The subscription carrying one of these is set to cancel at the end of its
 * first period as soon as it starts — so "$1,190 every 3 years" in Stripe's
 * own screens is never actually charged a second time.
 */
const NON_RENEWING: ReadonlySet<string> = new Set(["Premium"]);

/** By plan key, for our own checkout. */
export function isNonRenewingPlan(key: ElitePlanKey): boolean {
  return NON_RENEWING.has(planLabel(key));
}

/**
 * By plan name, for a subscription that arrived some other way — a member
 * switching plans inside Stripe's billing portal, where we never see a key.
 */
export function isNonRenewingPlanName(plan: string | null | undefined): boolean {
  return Boolean(plan && NON_RENEWING.has(plan.trim()));
}

export function planLabel(key: ElitePlanKey): string {
  return { basic: "Basic", pro: "Pro", premium: "Premium" }[key];
}

// --- Analysis pricing -------------------------------------------------------
//
//   single  $295 + GST = $324.50  →  1 analysis
//   pack    $400 + GST = $440.00  →  3 analyses
//
// The pack is a single charge for all three, matching the Stripe product
// ("Full analysis of three commercial properties. One-off purchase, 3 credits")
// and confirmed by Ilong 2026-09-21. Mish's page words it as "add 2 more" —
// written for her funnel, where the first has already been paid for — but in
// the portal the choice comes before any payment, so $440 covers all three.

export const ANALYSIS_CREDITS: Record<AnalysisKind, number> = {
  single: 1,
  pack: 3,
};

/** Line items for an analysis checkout, honouring the Elite price when one exists. */
export function analysisLineItems(
  kind: AnalysisKind,
  elite: boolean,
): { price: string; quantity: number }[] | null {
  const single = (elite && ELITE_PRICE.analysisSingle()) || PRICE.analysisSingle();
  const pack = (elite && ELITE_PRICE.analysisPack()) || PRICE.analysisPack();
  if (!single) return null;
  if (kind === "single") return [{ price: single, quantity: 1 }];
  if (!pack) return null;
  // One charge covering all three — not the single plus the pack.
  return [{ price: pack, quantity: 1 }];
}

/**
 * How long unused credits last. Mish's 3-pack page promises "within the next 30
 * days, you need to give us the two more properties", so 30 is the default.
 * Set ANALYSIS_CREDIT_EXPIRY_DAYS=0 for credits that never lapse.
 */
export function creditsExpireAt(): string | null {
  const raw = process.env.ANALYSIS_CREDIT_EXPIRY_DAYS;
  const days = raw === undefined ? 30 : Number(raw);
  if (!Number.isFinite(days) || days <= 0) return null;
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

/**
 * Buying an analysis lifts a free member to Elite (Ilong, 2026-09-17).
 * Left open-ended by default — which is literally what was asked, but note a
 * single $324.50 purchase then buys the same access as a $395/yr subscription.
 * Set ANALYSIS_ELITE_GRANT_DAYS to time-limit it instead.
 */
export function analysisEliteGrantExpiry(): string | null {
  const raw = process.env.ANALYSIS_ELITE_GRANT_DAYS;
  if (!raw) return null;
  const days = Number(raw);
  if (!Number.isFinite(days) || days <= 0) return null;
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

// --- Reading Stripe objects -------------------------------------------------

/**
 * The paid period end, for membership_expires_at.
 *
 * On recent API versions `current_period_end` moved off the Subscription and
 * onto the subscription ITEM. Reading only the old location silently yields
 * undefined — which would write a null expiry, meaning "never downgrade".
 */
export function subscriptionPeriodEnd(sub: Stripe.Subscription): string | null {
  const legacy = (sub as unknown as { current_period_end?: number }).current_period_end;
  const item = sub.items?.data?.[0] as unknown as { current_period_end?: number } | undefined;
  const epoch = item?.current_period_end ?? legacy;
  return epoch ? new Date(epoch * 1000).toISOString() : null;
}

/** plan_name metadata off a price/product, e.g. "Basic" or "Analysis3". */
export function planNameFrom(
  obj: { metadata?: Stripe.Metadata | null } | null | undefined,
): string | null {
  const v = obj?.metadata?.plan_name;
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** Does this plan_name identify an analysis purchase rather than a membership? */
export function isAnalysisPlan(planName: string | null): boolean {
  return Boolean(planName && /^analysis/i.test(planName));
}

// --- Display pricing --------------------------------------------------------
// What the member sees (GST-inclusive, as configured in Stripe). One analysis
// $295+GST = $324.50; all three for $400+GST = $440, against $973.50 bought one
// at a time.
export const ANALYSIS_PRICE_DISPLAY = {
  single: "$324.50",
  pack: "$440.00",
  // Three bought one at a time would be $973.50.
  packSaving: "save $533.50",
};
