import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { stripeClient } from "@/lib/stripe";
import { appBaseUrl } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * "Manage membership" — opens Stripe's own billing portal so members can update
 * their card, download invoices or cancel, without emailing Mish.
 *
 * Cancelling there takes effect at the end of the period they've paid for, not
 * instantly; `customer.subscription.deleted` then downgrades them.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const stripe = stripeClient();
  if (!stripe) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 503 });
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
    // Kartra-billed members have no Stripe customer — they can't self-manage
    // here, and should be pointed at Kartra (or at support) instead.
    return NextResponse.json(
      { error: "No Stripe billing record for this account." },
      { status: 404 },
    );
  }

  const base = appBaseUrl() || new URL(req.url).origin;
  // Pinned to a configuration that lists all three plans under "Update your
  // subscription". Left unset, Stripe uses the account default, whose product
  // list is maintained in the dashboard and drifts out of step with ours.
  const configuration = process.env.STRIPE_PORTAL_CONFIGURATION_ID;
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    ...(configuration ? { configuration } : {}),
    return_url: `${base}/vip/billing`,
  });
  return NextResponse.json({ url: session.url });
}

/** Anchor-friendly: `/api/stripe/portal` as a link, mirroring the checkout route. */
export async function GET(req: Request) {
  const res = await POST(req);
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  const base = appBaseUrl() || new URL(req.url).origin;
  if (!res.ok || !body.url) {
    const reason = encodeURIComponent(body.error ?? "portal_unavailable");
    return NextResponse.redirect(`${base}/vip/elite?error=${reason}`, 303);
  }
  return NextResponse.redirect(body.url, 303);
}
