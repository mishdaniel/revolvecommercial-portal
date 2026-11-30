import { getCurrentUser, isElite, isManager } from "@/lib/auth";
import {
  currentVipMonth,
  getVipMonths,
  getPublishedVipList,
  getRegisteredMonths,
  getReportAvailability,
} from "@/lib/data/repository";
import { VipList } from "@/components/member/VipList";
import { withMemberPrefill } from "@/lib/checkout";
import { paymentProvider } from "@/lib/payments";
import { creditBalance } from "@/lib/entitlements";
import { resourcesForPlan } from "@/lib/resources";
import { createAdminClient } from "@/lib/supabase/admin";

// The Elite CTAs go to the portal's own Elite page, which carries the three
// plans and checks out through Stripe (Ilong, 2026-09-21). Under
// PAYMENTS_PROVIDER=kartra they fall back to Mish's /page/pvip instead.
const KARTRA_UPGRADE_URL =
  process.env.NEXT_PUBLIC_ELITE_CHECKOUT_URL ??
  process.env.NEXT_PUBLIC_VIP_LANDING_URL ??
  "https://revolvecommercia.kartra.com/page/pvip";

export const dynamic = "force-dynamic";

export default async function VipPage({
  searchParams,
}: {
  searchParams?: { month?: string; preview?: string; welcome?: string };
}) {
  const user = await getCurrentUser();
  const mgr = isManager(user?.role);
  // Managers can preview either member experience; default to Elite, and
  // ?preview=free renders exactly what a Free member sees.
  const elite = isElite(user?.role) || (mgr && searchParams?.preview !== "free");

  const current = currentVipMonth();
  const [publishedMonths, registered] = await Promise.all([
    getVipMonths(),
    getRegisteredMonths(),
  ]);
  // Offer every registered month + any published month + the current month, so
  // a member can switch between e.g. September and October even before October
  // has a list. Default to the most recent month that actually has a list.
  const months = Array.from(
    new Set([current, ...registered.map((r) => r.month), ...publishedMonths]),
  )
    .sort()
    .reverse();
  const month = searchParams?.month ?? publishedMonths[0] ?? current;

  const properties = await getPublishedVipList(month, { elite });
  const credits = user
    ? await creditBalance(user.id)
    : { remaining: 0, expiresAt: null };

  // In-portal: no prefill needed, because the Stripe session carries the user
  // id. On the Kartra fallback the paying email is the only thing tying a
  // payment to an account, so it is prefilled there.
  const checkoutUrl =
    paymentProvider() === "stripe"
      ? "/vip/elite"
      : withMemberPrefill(KARTRA_UPGRADE_URL, {
          email: user?.email,
          firstName: user?.displayName?.split(" ")[0],
        });

  // Plan documents are listed once, under the whole list. The plan is read
  // with the admin client so it does not depend on the member's own RLS view.
  const admin = createAdminClient();
  const { data: profile } = admin && user
    ? await admin
        .from("user_profiles")
        .select("membership_plan")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };

  // Which of the listed properties already have a finished analysis, so the
  // list can mark them (and show which ones still don't). Read server-side with
  // the service-role client — property_reports is manager-only under RLS.
  const analysisReady = await getReportAvailability(properties.map((p) => p.id));

  return (
    <VipList
      analysisReady={analysisReady}
      resources={resourcesForPlan((profile?.membership_plan as string) ?? null, mgr)}
      properties={properties}
      month={month}
      months={months}
      elite={elite}
      upgradeUrl={checkoutUrl}
      canPreview={mgr}
      welcome={searchParams?.welcome === "1"}
      credits={credits.remaining}
      creditsExpireAt={credits.expiresAt}
    />
  );
}
