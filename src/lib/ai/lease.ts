// ============================================================================
// Lease document analysis (brief 4.6). Claude (Haiku) reads the lease PDF and
// extracts structured fields. Uses the SDK's document content block with a
// base64 PDF source.
// ============================================================================

import { getAnthropic, EXTRACTION_MODEL } from "./client";
import { LEASE_SYSTEM, LEASE_SCHEMA } from "./prompts";
import type { LeaseExtraction } from "@/lib/types";

export async function extractLease(pdfBase64: string): Promise<LeaseExtraction> {
  const client = getAnthropic();
  if (!client) throw new Error("ANTHROPIC_API_KEY not configured");

  const res = await client.messages.create({
    model: EXTRACTION_MODEL,
    max_tokens: 1200,
    system: LEASE_SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "document",
            source: { type: "base64", media_type: "application/pdf", data: pdfBase64 },
          },
          {
            type: "text",
            text: "Extract the lease fields from this document using the record_lease tool. Return null for anything not stated.",
          },
        ],
      },
    ],
    tools: [
      {
        name: "record_lease",
        description: "Record the structured lease fields extracted from the PDF.",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        input_schema: LEASE_SCHEMA as any,
      },
    ],
    tool_choice: { type: "tool", name: "record_lease" },
  });

  const block = res.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") {
    throw new Error("Lease extraction returned no structured output");
  }
  return block.input as LeaseExtraction;
}
