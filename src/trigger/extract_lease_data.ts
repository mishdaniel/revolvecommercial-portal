// ============================================================================
// extract_lease_data — triggered on lease document upload. Downloads the PDF
// from Supabase Storage, runs Claude (Haiku) extraction, and writes the
// structured fields back to documents.extracted_data. (brief 4.6 / 5.4)
// ============================================================================

import { task } from "@trigger.dev/sdk/v3";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractLease } from "@/lib/ai/lease";
import { hasAnthropic } from "@/lib/ai/client";
import { notifySlack } from "@/lib/notify";

export const extractLeaseData = task({
  id: "extract-lease-data",
  maxDuration: 300,
  run: async (payload: { documentId: string }) => {
    const supabase = createAdminClient();
    if (!supabase) throw new Error("Service-role Supabase not configured");

    const { data: doc } = await supabase
      .from("documents")
      .select("*")
      .eq("id", payload.documentId)
      .maybeSingle();
    if (!doc) throw new Error(`Document ${payload.documentId} not found`);
    if (!doc.storage_path) throw new Error("Document has no storage_path");

    if (!hasAnthropic()) {
      await supabase
        .from("documents")
        .update({ extraction_status: "failed" })
        .eq("id", payload.documentId);
      throw new Error("ANTHROPIC_API_KEY not configured");
    }

    try {
      const { data: file } = await supabase.storage
        .from("documents")
        .download(doc.storage_path as string);
      if (!file) throw new Error("Could not download PDF from storage");

      const buffer = Buffer.from(await file.arrayBuffer());
      const pdfBase64 = buffer.toString("base64");

      const extracted = await extractLease(pdfBase64);

      await supabase
        .from("documents")
        .update({
          extracted_data: extracted,
          extraction_status: "complete",
          extracted_at: new Date().toISOString(),
        })
        .eq("id", payload.documentId);

      return { ok: true, tenant: extracted.tenant_name };
    } catch (err) {
      await supabase
        .from("documents")
        .update({ extraction_status: "failed" })
        .eq("id", payload.documentId);
      await notifySlack(`extract_lease_data failed for ${payload.documentId}: ${String(err)}`);
      throw err;
    }
  },
});
