// ============================================================================
// Which checkout the portal sends people to — SERVER ONLY.
//
// Mish's live payment pages are in Kartra (the checkout front end; the money
// still settles into her Stripe account). Those pages are the offer as written
// and approved, so the portal links to them:
//
//   /page/property-analysis        → checkout/0b222021…   $295 + GST
//   /page/property-analysis-3pack  → pay/gzDX7LdQK6oQ     "add 2 more, $400 + GST"
//   /page/pvip                     → the three Elite plans (JS modal, no direct URL)
//
// The Stripe routes built alongside this stay in the tree and work; flip
// PAYMENTS_PROVIDER=stripe to use them instead. Keeping both is deliberate —
// Jan's note says everything should end up on Stripe, but the Kartra pages are
// what exists and converts today.
// ============================================================================

export type PaymentProvider = "kartra" | "stripe";

export function paymentProvider(): PaymentProvider {
  // Stripe by default (Jan and Nissan, 2026-09-21: "the stripe payment needs to
  // be set up in the portal not on kartra"). A Stripe session we create carries
  // the Supabase user id and the property id, so a payment can never be
  // orphaned by someone checking out under a different email — the reason the
  // analysis_intents matching layer exists for the Kartra path.
  return process.env.PAYMENTS_PROVIDER === "kartra" ? "kartra" : "stripe";
}

// --- Kartra checkout URLs ---------------------------------------------------
// Defaults are the live links read off Mish's pages; env overrides let these
// change without a deploy.

const KARTRA = {
  /** Single analysis — $295 + GST. */
  single: () =>
    process.env.KARTRA_CHECKOUT_ANALYSIS_SINGLE ||
    "https://revolvecommercia.kartra.com/checkout/0b222021ca4209b558ad7e4f7bb845a3",

  /**
   * "Yes, add 2 more analyses for $400 + GST" — the upsell.
   * NOTE this is the two EXTRA analyses, not three. On Kartra it is shown after
   * the single is paid for; in the portal we surface it alongside, because Mish
   * revised the order on the call ("before they actually pay, they should have
   * that option").
   */
  pack: () =>
    process.env.KARTRA_CHECKOUT_ANALYSIS_PACK ||
    "https://revolvecommercia.kartra.com/pay/gzDX7LdQK6oQ",

  /** The Elite offer page. Its three Subscribe buttons open a JS modal, so we
   *  can only link to the page itself — not to a specific plan. */
  elite: () =>
    process.env.NEXT_PUBLIC_ELITE_CHECKOUT_URL ||
    "https://revolvecommercia.kartra.com/page/pvip",
};

export function analysisCheckoutUrl(kind: "single" | "pack"): string {
  return kind === "pack" ? KARTRA.pack() : KARTRA.single();
}

export function eliteCheckoutUrl(): string {
  return KARTRA.elite();
}

/**
 * Product names Kartra may send for an analysis purchase, so the webhook can
 * tell an analysis from a membership. Matching is case-insensitive substring.
 */
export function analysisProductMatchers(): string[] {
  const extra = (process.env.KARTRA_ANALYSIS_PRODUCTS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return [
    "property analysis",
    "financial analysis",
    "analyse my property",
    "analysis",
    ...extra,
  ];
}

/** Does this Kartra product/plan name look like an analysis rather than a membership? */
export function looksLikeAnalysis(name: string | null | undefined): boolean {
  if (!name) return false;
  const n = name.toLowerCase();
  return analysisProductMatchers().some((m) => n.includes(m));
}

/**
 * How many analyses a Kartra purchase grants.
 *
 * The upsell is "add 2 more", so it grants TWO on top of the single they have
 * already bought — never three. Getting this wrong would hand out a free
 * analysis, which is the same trap as the `metadata.credits = 3` on the Stripe
 * pack product.
 */
export function creditsForKartraProduct(name: string | null | undefined): number {
  const n = (name ?? "").toLowerCase();
  if (/\b2\b|two|more|pack|3-?pack/.test(n)) return 2;
  return 1;
}

// --- Where the offer itself lives -------------------------------------------
//
// "kartra" (default): the portal shows a short bridge naming the property they
// picked, then sends them to Mish's own sales page. Her page is the offer as
// written and approved, and it keeps Kartra's funnel analytics intact — a sale
// that never touches the page never shows up in her numbers.
//
// "portal": the full offer is rendered in the portal (AnalysisOffer) and links
// straight to the Kartra checkout, skipping the sales page.
//
// Either way the selection is recorded first, so the payment can be matched
// back to the right property.

export type AnalysisOfferMode = "kartra" | "portal";

export function analysisOfferMode(): AnalysisOfferMode {
  // Matches the provider default: the offer is shown in the portal and paid for
  // in the portal. Set ANALYSIS_OFFER_MODE=kartra to hand off to Mish's pages.
  return process.env.ANALYSIS_OFFER_MODE === "kartra" ? "kartra" : "portal";
}

/** Mish's public sales pages (not the checkout). */
export function analysisPageUrl(kind: "single" | "pack"): string {
  if (kind === "pack") {
    return (
      process.env.KARTRA_PAGE_ANALYSIS_PACK ||
      "https://revolvecommercia.kartra.com/page/property-analysis-3pack"
    );
  }
  return (
    process.env.KARTRA_PAGE_ANALYSIS ||
    "https://revolvecommercia.kartra.com/page/property-analysis"
  );
}
