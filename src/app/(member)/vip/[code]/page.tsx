import { redirect, notFound } from "next/navigation";
import { getCurrentUser, isElite, isManager, isVip } from "@/lib/auth";
import { getPropertyByCode, getReport, isPublished } from "@/lib/data/repository";
import { hasAnalysisAccess, creditBalance } from "@/lib/entitlements";
import { ANALYSIS_PRICE_DISPLAY } from "@/lib/stripe";
import { analysisOfferMode, paymentProvider } from "@/lib/payments";
import { VipPropertyDetail } from "@/components/member/VipPropertyDetail";

export const dynamic = "force-dynamic";

export default async function VipPropertyPage({
  params,
}: {
  params: { code: string };
}) {
  const user = await getCurrentUser();
  // Free members now reach this page too — buying an analysis is open to them
  // (Ilong, 2026-09-17), and Mish's flow has them selecting a property before
  // any payment. What a free member may SEE here is still restricted below.
  if (!isVip(user?.role) && !isManager(user?.role)) redirect("/vip");

  const property = await getPropertyByCode(params.code);
  if (!property) notFound();
  // Only published properties are member-visible.
  if (!(await isPublished(property.id))) redirect("/vip");

  const manager = isManager(user?.role);
  const [entitled, credits] = user
    ? await Promise.all([
        hasAnalysisAccess(user.id, property.id),
        creditBalance(user.id),
      ])
    : [false, { remaining: 0, expiresAt: null }];

  // The free-member projection: no address, no suburb, no source link — either
  // one lets them find the listing and cut Revolve out. Paying for the analysis
  // is what unlocks it, so an entitled member sees the property in full.
  const visible =
    manager || isElite(user?.role) || entitled
      ? property
      : { ...property, address: null, suburb: null, im_url: null, source_url: null };

  return (
    <VipPropertyDetail
      property={visible}
      report={await getReport(property.id)}
      entitled={entitled || manager}
      credits={credits.remaining}
      creditsExpireAt={credits.expiresAt}
      pricing={ANALYSIS_PRICE_DISPLAY}
      offerMode={analysisOfferMode()}
      provider={paymentProvider()}
    />
  );
}
