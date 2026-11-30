import { getCurrentUser, isElite, isManager } from "@/lib/auth";
import { EliteOffer, type ElitePlan } from "@/components/member/EliteOffer";
import { withMemberPrefill } from "@/lib/checkout";
import { stripeConfigured } from "@/lib/stripe";
import { paymentProvider, eliteCheckoutUrl } from "@/lib/payments";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Checkout targets. Payment still lives outside the portal (Kartra today,
// Stripe once Mish's account is connected), so each plan takes its own URL and
// falls back to the single Elite checkout already configured.
const FALLBACK =
  process.env.NEXT_PUBLIC_ELITE_CHECKOUT_URL ??
  process.env.NEXT_PUBLIC_VIP_LANDING_URL ??
  "https://revolvecommercia.kartra.com/page/pvip";

const STRATEGY_CALL_URL =
  process.env.NEXT_PUBLIC_STRATEGY_CALL_URL ??
  "https://calendly.com/revolvecommercial/quick-chat";

const PLANS: ElitePlan[] = [
  {
    name: "Basic",
    tagline: "Instant access",
    price: "$39/mo",
    gst: "Including GST",
    term: "Monthly membership",
    who: "Trying it out",
    includes:
      "PICKS: Monthly Portfolio Picks (price, income, yield, type, region, links, IM, comments). Cancel anytime.",
    checkoutUrl: process.env.NEXT_PUBLIC_ELITE_CHECKOUT_MONTHLY ?? FALLBACK,
    stripePlan: "basic" as const,
  },
  {
    name: "Pro",
    tagline: "Instant access",
    price: "$395/yr",
    gst: "Including GST",
    term: "Annual (best value) — save $73",
    who: "Committed investors",
    includes:
      "Everything in Basic, plus additional property details and the 100+ point Due-Diligence checklist.",
    checkoutUrl: process.env.NEXT_PUBLIC_ELITE_CHECKOUT_ANNUAL ?? FALLBACK,
    stripePlan: "pro" as const,
    featured: true,
  },
  {
    name: "Premium",
    tagline: "Full membership",
    price: "$1,190",
    gst: "Including GST",
    term: "3-year full membership — save $214",
    who: "Serious builders",
    includes:
      "Everything in Pro, locked in for 3 years, plus the Due-Diligence Book and Legal & Conveyancing Book.",
    checkoutUrl: process.env.NEXT_PUBLIC_ELITE_CHECKOUT_3YEAR ?? FALLBACK,
    stripePlan: "premium" as const,
  },
];

export default async function ElitePage({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  const user = await getCurrentUser();
  // Managers previewing the member portal are not "already Elite" — they should
  // see the page as a Free member does.
  const alreadyElite = isElite(user?.role) && !isManager(user?.role);

  // What they are currently paying for. Read with the service-role client so
  // the billing columns are available regardless of the member's RLS view.
  let membership:
    | { plan: string | null; expiresAt: string | null; billingSource: string | null; manageable: boolean }
    | undefined;
  if (alreadyElite && user) {
    const admin = createAdminClient();
    const { data } = admin
      ? await admin
          .from("user_profiles")
          .select("membership_plan, membership_expires_at, billing_source, stripe_customer_id")
          .eq("id", user.id)
          .maybeSingle()
      : { data: null };
    membership = {
      plan: (data?.membership_plan as string) ?? null,
      expiresAt: (data?.membership_expires_at as string) ?? null,
      billingSource: (data?.billing_source as string) ?? null,
      // Without a Stripe customer there is nothing for the billing portal to
      // open — a Kartra-era member, or one upgraded by hand.
      manageable: Boolean(data?.stripe_customer_id),
    };
  }

  // With Stripe configured, the three buttons go through our own checkout
  // route: the session then carries the Supabase user id, so the payment is
  // matched to the account rather than to whatever email they typed. Without
  // Stripe we fall back to the Kartra links, prefilled with their details so
  // the Kartra webhook has the best chance of matching on email.
  const plans = PLANS.map((plan) => ({
    ...plan,
    // Subscriptions run through the portal on Stripe, same as the analysis
    // (Ilong, 2026-09-21). The session carries the Supabase user id, so the
    // payment is tied to the account rather than to whatever email was typed.
    // PAYMENTS_PROVIDER=kartra falls back to Mish’s /page/pvip — but only to
    // the page, since its three Subscribe buttons open a JS modal with no
    // linkable per-plan URL.
    checkoutUrl: paymentProvider() === "stripe" && stripeConfigured()
      ? `/api/stripe/checkout?plan=${plan.stripePlan}`
      : withMemberPrefill(eliteCheckoutUrl(), {
          email: user?.email,
          firstName: user?.displayName?.split(" ")[0],
        }),
  }));

  return (
    <EliteOffer
      plans={plans}
      strategyCallUrl={STRATEGY_CALL_URL}
      manageUrl={stripeConfigured() ? "/api/stripe/portal" : undefined}
      alreadyElite={alreadyElite}
      membership={membership}
      notice={searchParams?.error}
    />
  );
}
