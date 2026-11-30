import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPropertyByCode } from "@/lib/data/repository";
import { appBaseUrl } from "@/lib/email";
import {
  stripeClient,
  stripeConfigured,
  analysisLineItems,
  elitePlanPrice,
  isSubscriptionPlan,
  planLabel,
  ANALYSIS_CREDITS,
  type AnalysisKind,
  type ElitePlanKey,
} from "@/lib/stripe";
import { isElite } from "@/lib/auth";
import { customerForMember } from "@/lib/stripe_customer";

/**
 * Create a Stripe Checkout Session — memberships and property analyses.
 *
 * Sessions are created HERE rather than using Payment Links so we can attach
 * the Supabase user id. The Kartra flow could only match a payment back to a
 * member by email, which orphaned anyone who paid from a different address
 * (hence `membership_unmatched`). Keying off the user id removes that whole
 * class of bug; the email is still sent as a fallback and a prefill.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const stripe = stripeClient();
  if (!stripe || !stripeConfigured()) {
    return NextResponse.json(
      { error: "Payments are not configured yet." },
      { status: 503 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    kind?: string;
    plan?: ElitePlanKey;
    analysis?: AnalysisKind;
    propertyCode?: string;
  };

  const base = appBaseUrl() || new URL(req.url).origin;

  // One customer per member, made before the session rather than by it — see
  // lib/stripe_customer.ts. Falls back to just the email if it cannot be
  // created, so a checkout never fails outright over billing bookkeeping.
  const customerId = await customerForMember(stripe, user);

  // Shared across both product types: this is what the webhook reads back.
  const common = {
    client_reference_id: user.id,
    ...(customerId
      ? { customer: customerId }
      : { customer_email: user.email ?? undefined }),
    allow_promotion_codes: true,
  };

  // --- Elite membership ----------------------------------------------------
  if (body.kind === "membership") {
    const plan = body.plan;
    if (!plan || !["basic", "pro", "premium"].includes(plan)) {
      return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
    }
    const price = elitePlanPrice(plan);
    if (!price) {
      return NextResponse.json(
        { error: "That plan is not available yet." },
        { status: 503 },
      );
    }

    const subscription = isSubscriptionPlan(plan);
    const metadata = {
      supabase_user_id: user.id,
      purchase_kind: "membership",
      plan_name: planLabel(plan),
    };

    const session = await stripe.checkout.sessions.create({
      ...common,
      mode: subscription ? "subscription" : "payment",
      line_items: [{ price, quantity: 1 }],
      metadata,
      // A subscription invoices itself. A one-off does not, unless asked —
      // so Premium used to leave no invoice at all, and the member's billing
      // page showed every plan they had ever been on except the one they were
      // actually on.
      ...(subscription
        ? {}
        : {
            invoice_creation: {
              enabled: true,
              invoice_data: {
                description: `Elite VIP membership — ${planLabel(plan)}`,
                metadata,
              },
            },
          }),
      // Later customer.subscription.* events don't carry the session's fields,
      // so the user id has to live on the subscription as well.
      ...(subscription ? { subscription_data: { metadata } } : {}),
      success_url: `${base}/vip/elite?welcome=1`,
      cancel_url: `${base}/vip/elite`,
    });
    return NextResponse.json({ url: session.url });
  }

  // --- Property analysis ---------------------------------------------------
  const analysis: AnalysisKind = body.analysis === "pack" ? "pack" : "single";
  if (!body.propertyCode) {
    return NextResponse.json({ error: "No property selected." }, { status: 400 });
  }
  const property = await getPropertyByCode(body.propertyCode);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const lineItems = analysisLineItems(analysis, isElite(user.role));
  if (!lineItems) {
    return NextResponse.json(
      { error: "Analysis pricing is not configured yet." },
      { status: 503 },
    );
  }

  const session = await stripe.checkout.sessions.create({
    ...common,
    mode: "payment",
    // Only needed when no customer was supplied; Stripe rejects it otherwise.
    ...(customerId ? {} : { customer_creation: "always" as const }),
    // Same as the membership above: without this a paid analysis produces no
    // invoice for the member to download.
    invoice_creation: {
      enabled: true,
      invoice_data: {
        description: `Property analysis — ${property.internal_code}`,
      },
    },
    line_items: lineItems,
    metadata: {
      supabase_user_id: user.id,
      purchase_kind: "analysis",
      analysis_kind: analysis,
      analysis_credits: String(ANALYSIS_CREDITS[analysis]),
      // The property they picked before paying — Mish's step 3, then step 5.
      property_id: property.id,
      property_code: property.internal_code,
    },
    success_url: `${base}/vip/${property.internal_code}?paid=1`,
    cancel_url: `${base}/vip/${property.internal_code}`,
  });

  return NextResponse.json({ url: session.url });
}

/**
 * Anchor-friendly entry point: `/api/stripe/checkout?plan=pro` creates the
 * session and redirects. The Elite page's three plan buttons are plain links
 * (they used to point straight at Kartra), so this keeps that markup intact.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const plan = url.searchParams.get("plan") as ElitePlanKey | null;
  const base = appBaseUrl() || url.origin;

  const res = await POST(
    new Request(req.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: req.headers.get("cookie") ?? "" },
      body: JSON.stringify({ kind: "membership", plan }),
    }),
  );

  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !body.url) {
    // Send them back to the offer rather than showing raw JSON.
    const reason = encodeURIComponent(body.error ?? "checkout_unavailable");
    return NextResponse.redirect(`${base}/vip/elite?error=${reason}`, 303);
  }
  return NextResponse.redirect(body.url, 303);
}
