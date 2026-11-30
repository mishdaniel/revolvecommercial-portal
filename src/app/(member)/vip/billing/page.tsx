import { redirect } from "next/navigation";
import { getCurrentUser, isVip, isManager } from "@/lib/auth";
import { getBillingSummary } from "@/lib/billing";
import { BillingView } from "@/components/member/BillingView";

// Per-request: a plan change made in Stripe's portal must show immediately on
// return, so this can never be cached.
export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const user = await getCurrentUser();
  if (!isVip(user?.role) && !isManager(user?.role)) redirect("/vip");
  if (!user) redirect("/login");

  return <BillingView summary={await getBillingSummary(user.id)} />;
}
