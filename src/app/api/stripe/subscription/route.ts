import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { stripeClient } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Cancel or resume the member's own subscription, in the portal.
 *
 * Cancelling sets `cancel_at_period_end` rather than ending it immediately —
 * they have paid for the current period and keep access until it runs out.
 * Stripe then fires `customer.subscription.deleted` at the end, and the webhook
 * drops them to free_vip. Resuming before that simply clears the flag.
 *
 * Deliberately not "delete the subscription now": that would strip access
 * someone has already paid for, and Stripe issues no refund for it.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const stripe = stripeClient();
  if (!stripe) {
    return NextResponse.json({ error: "Payments are not configured." }, { status: 503 });
  }

  const { action } = (await req.json().catch(() => ({}))) as { action?: string };
  if (action !== "cancel" && action !== "resume") {
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data } = admin
    ? await admin
        .from("user_profiles")
        .select("stripe_customer_id")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };

  const customerId = data?.stripe_customer_id as string | undefined;
  if (!customerId) {
    return NextResponse.json(
      { error: "No billing record for this account." },
      { status: 404 },
    );
  }

  // Find their live subscription rather than trusting a stored id, which can go
  // stale if they changed plan in Stripe's portal.
  const subs = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 10 });
  const live = subs.data.find((s) =>
    ["active", "trialing", "past_due", "unpaid"].includes(s.status),
  );
  if (!live) {
    return NextResponse.json(
      { error: "No active subscription to change." },
      { status: 404 },
    );
  }

  const updated = await stripe.subscriptions.update(live.id, {
    cancel_at_period_end: action === "cancel",
  });

  return NextResponse.json({
    ok: true,
    cancelAtPeriodEnd: updated.cancel_at_period_end,
  });
}
