import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPropertyByCode } from "@/lib/data/repository";
import { createAdminClient } from "@/lib/supabase/admin";
import { withMemberPrefill } from "@/lib/checkout";
import {
  analysisCheckoutUrl,
  analysisPageUrl,
  analysisOfferMode,
  paymentProvider,
} from "@/lib/payments";

/**
 * Remember which property a member selected, then hand back the Kartra
 * checkout URL to send them to.
 *
 * This is the missing link Mish described. A Kartra checkout URL is the same
 * for everyone — it cannot carry a property id — so the selection is recorded
 * here first. When Kartra's payment webhook arrives with only an email, we
 * match it to the most recent unconsumed intent for that member and analyse
 * the property they actually chose.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    propertyCode?: string;
    kind?: "single" | "pack";
  };
  const kind = body.kind === "pack" ? "pack" : "single";

  if (!body.propertyCode) {
    return NextResponse.json({ error: "No property selected." }, { status: 400 });
  }
  const property = await getPropertyByCode(body.propertyCode);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Purchases need the live database." },
      { status: 503 },
    );
  }

  // Supersede any earlier unfinished selection: only the latest one should be
  // matchable, or an abandoned checkout could claim a later payment.
  await admin
    .from("analysis_intents")
    .update({ consumed_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("consumed_at", null);

  const { error } = await admin.from("analysis_intents").insert({
    user_id: user.id,
    property_id: property.id,
    kind,
    email: user.email,
  });
  if (error) {
    return NextResponse.json({ error: "Could not record your selection." }, { status: 500 });
  }

  // In "kartra" mode they go to Mish's sales page and buy from there — her
  // page carries the pitch and her funnel tracking. In "portal" mode the pitch
  // was already shown here, so go straight to the checkout.
  const base =
    analysisOfferMode() === "kartra" ? analysisPageUrl(kind) : analysisCheckoutUrl(kind);

  // Carry their registered email into Kartra. The payment webhook matches on
  // the PAYING address, so if they check out under a different one we get the
  // money but cannot tie it to their account or to the property they picked.
  // Prefilling only sets a default — they can still type another address, which
  // is why grantAnalysisFromKartra logs unmatched payments rather than guessing.
  const url = withMemberPrefill(base, {
    email: user.email,
    firstName: user.displayName?.split(" ")[0],
  });

  return NextResponse.json({ url, provider: paymentProvider() });
}
