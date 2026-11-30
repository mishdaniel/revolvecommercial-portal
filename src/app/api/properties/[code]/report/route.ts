import { NextResponse } from "next/server";
import { getCurrentUser, isManager } from "@/lib/auth";
import { getPropertyByCode, getReport, upsertReport } from "@/lib/data/repository";
import { hasAnalysisAccess, consumeCredit } from "@/lib/entitlements";
import { generateReport } from "@/lib/ai/report";
import { generatePropertyReport } from "@/trigger/generate_property_report";

// Report generation runs web-search research + two model calls — allow up to
// 5 minutes (Vercel caps this per plan; on Pro/Enterprise it takes effect).
export const maxDuration = 300;

// Async when Trigger.dev is configured: generate in the background and email the
// requester when ready. Without it (local/demo), fall back to synchronous.
const asyncEnabled = () => Boolean(process.env.TRIGGER_SECRET_KEY);

/**
 * Generate the property report — Due Diligence + Executive Summary.
 *
 * PAID. Elite membership alone is no longer enough: Mish's whole reason for the
 * Stripe work was that members were sending in properties expecting a free
 * analysis ("we need to structure it in such a way that they need to know that
 * they've got to go through the payment system"). A member reaches this route
 * either already entitled to the property, or holding an unused credit from the
 * pack — otherwise it answers 402 and the UI shows the offer.
 *
 * When Trigger.dev is configured, generation runs in the background (~30–90s of
 * web-search research) and the requester is emailed when it's ready; the request
 * returns immediately. Otherwise it generates synchronously and returns the
 * report inline.
 */
export async function POST(
  _req: Request,
  { params }: { params: { code: string } },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const property = await getPropertyByCode(params.code);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Managers generate freely — it's their own research tool.
  if (!isManager(user.role)) {
    const entitled = await hasAnalysisAccess(user.id, property.id);
    if (!entitled) {
      // A pack buyer with credits left can spend one here, which is how the
      // second and third properties get analysed without paying again.
      const spent = await consumeCredit(user.id, property.id);
      if (!spent) {
        return NextResponse.json(
          { error: "This analysis has not been purchased.", code: "payment_required" },
          { status: 402 },
        );
      }
    }
  }

  // --- Async path: hand off to the background job, respond immediately. ---
  if (asyncEnabled()) {
    await upsertReport(property.id, { status: "generating" }, user.id);
    await generatePropertyReport.trigger({
      property,
      propertyCode: property.internal_code,
      recipientEmail: user.email,
      recipientName: user.displayName,
      requestedById: user.id,
    });
    return NextResponse.json({
      ok: true,
      async: true,
      message: user.email
        ? `Thank you for requesting this report. We're preparing it now and will email it to ${user.email} when it's ready.`
        : "Thank you for requesting this report. We're preparing it now — check back shortly.",
    });
  }

  // --- Synchronous fallback (local / demo / no Trigger). ---
  await upsertReport(property.id, { status: "generating" }, user.id);
  try {
    const result = await generateReport(property);
    const report = await upsertReport(property.id, {
      status: "complete",
      composite_score: result.composite_score,
      due_diligence: result.due_diligence,
      executive_summary: result.executive_summary,
      model: result.model,
      error: null,
      generated_at: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true, report });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Report generation failed";
    await upsertReport(property.id, { status: "failed", error: message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** Read the current report — managers, or a member who has paid for it. */
export async function GET(
  _req: Request,
  { params }: { params: { code: string } },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const property = await getPropertyByCode(params.code);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!isManager(user.role) && !(await hasAnalysisAccess(user.id, property.id))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const report = await getReport(property.id);
  return NextResponse.json({ report });
}
