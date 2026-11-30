// ============================================================================
// generate_property_report — background due-diligence report generation.
//
// Report generation runs web-search research + two model calls and takes ~30–90s
// — too long to block the member's request. Mish's call: on request, tell the
// member "it will be sent to your mailbox", generate in the background, then
// email them when it's ready.
//
// The API route (`/api/properties/[code]/report`) triggers this task with the
// already-loaded property + financial inputs (so the job needs no cookie-scoped
// DB reads), then returns immediately. The job generates, persists via the
// service-role client (`upsertReport`), and emails the requester.
//
// Requires TRIGGER_SECRET_KEY (to trigger) + SUPABASE_SERVICE_ROLE_KEY (to write)
// + RESEND_API_KEY/EMAIL_FROM (to email). When Trigger isn't configured the route
// falls back to synchronous generation.
// ============================================================================

import { task } from "@trigger.dev/sdk/v3";
import { generateReport } from "@/lib/ai/report";
import { upsertReport } from "@/lib/data/repository";
import { sendEmail, reportReadyEmail } from "@/lib/email";
import type { Property } from "@/lib/types";

export interface GenerateReportPayload {
  property: Property;
  propertyCode: string;
  recipientEmail: string | null;
  recipientName: string | null;
  requestedById: string;
}

export const generatePropertyReport = task({
  id: "generate-property-report",
  maxDuration: 600,
  // Web search + model calls are expensive; avoid re-running many times. One
  // retry covers a transient search/model hiccup without doubling cost twice.
  retry: { maxAttempts: 2, minTimeoutInMs: 2000, maxTimeoutInMs: 10000, factor: 2 },
  run: async (payload: GenerateReportPayload) => {
    const { property, propertyCode, recipientEmail, recipientName, requestedById } = payload;

    try {
      const result = await generateReport(property);
      await upsertReport(
        property.id,
        {
          status: "complete",
          composite_score: result.composite_score,
          due_diligence: result.due_diligence,
          executive_summary: result.executive_summary,
          model: result.model,
          error: null,
          generated_at: new Date().toISOString(),
        },
        requestedById,
      );

      if (recipientEmail) {
        const label =
          property.address ?? ([property.suburb, property.state].filter(Boolean).join(", ") || propertyCode);
        const msg = reportReadyEmail({ recipientName, propertyLabel: label, code: propertyCode });
        await sendEmail({ to: recipientEmail, ...msg });
      }

      return { ok: true, code: propertyCode, emailed: Boolean(recipientEmail) };
    } catch (e) {
      const message = e instanceof Error ? e.message : "Report generation failed";
      await upsertReport(property.id, { status: "failed", error: message });
      throw e; // surface to Trigger for retry / observability
    }
  },
});
