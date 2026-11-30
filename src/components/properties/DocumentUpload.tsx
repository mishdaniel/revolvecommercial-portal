"use client";

// Lease document upload + extracted-data display (brief 4.6). Uploads a PDF to
// the documents API; the extract_lease_data Trigger job fills extracted_data,
// which renders here once complete.
import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Loader2 } from "lucide-react";
import { SmallCaps } from "@/components/ui/primitives";
import { ink, paper, gold, rule, muted, good, fontBody, fontMono } from "@/lib/design/tokens";
import type { DocumentRecord } from "@/lib/types";

const LEASE_FIELDS: { key: keyof NonNullable<DocumentRecord["extracted_data"]>; label: string }[] = [
  { key: "tenant_name", label: "Tenant" },
  { key: "lease_commencement", label: "Commencement" },
  { key: "lease_expiry", label: "Expiry" },
  { key: "wale_remaining", label: "WALE remaining" },
  { key: "rental_review_type", label: "Review type" },
  { key: "lease_structure", label: "Lease structure" },
  { key: "options_remaining", label: "Options" },
  { key: "make_good_summary", label: "Make-good" },
  { key: "security_details", label: "Bank guarantee / bond" },
];

export function DocumentUpload({
  code,
  documents,
}: {
  code: string;
  documents: DocumentRecord[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg(null);
    const form = new FormData();
    form.append("file", file);
    form.append("type", "lease");
    const res = await fetch(`/api/properties/${code}/documents`, { method: "POST", body: form });
    setBusy(false);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setMsg(d.error ?? "Upload failed.");
      return;
    }
    setMsg("Uploaded — lease extraction queued.");
    startTransition(() => router.refresh());
  }

  return (
    <div className="mt-4">
      <label
        className="inline-flex items-center gap-2 cursor-pointer"
        style={{ fontFamily: fontBody, fontSize: "0.82rem", padding: "9px 16px", border: `1px solid ${rule}`, color: muted, background: paper, fontWeight: 500 }}
      >
        {busy ? <Loader2 size={14} className="animate-spin" strokeWidth={1.5} /> : <Upload size={14} strokeWidth={1.5} />}
        Upload Lease Agreement (PDF)
        <input type="file" accept="application/pdf" hidden onChange={onFile} disabled={busy} />
      </label>
      {msg && <span style={{ marginLeft: 12, fontFamily: fontBody, fontSize: "0.78rem", color: good }}>{msg}</span>}

      {documents.length > 0 && (
        <div className="mt-6 space-y-4">
          {documents.map((doc) => (
            <div key={doc.id} style={{ border: `1px solid ${rule}`, background: paper, padding: 18 }}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2" style={{ fontFamily: fontBody, fontSize: "0.85rem", color: ink }}>
                  <FileText size={14} strokeWidth={1.5} style={{ color: gold }} />
                  {doc.filename}
                </div>
                <span
                  style={{
                    fontFamily: fontMono,
                    fontSize: "0.68rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.12em",
                    padding: "2px 8px",
                    border: `1px solid ${doc.extraction_status === "complete" ? good : rule}`,
                    color: doc.extraction_status === "complete" ? good : muted,
                  }}
                >
                  {doc.extraction_status}
                </span>
              </div>

              {doc.extracted_data && (
                <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 mt-4" style={{ borderTop: `1px solid ${rule}`, paddingTop: 14 }}>
                  {LEASE_FIELDS.map((f) => (
                    <div key={f.key} className="flex justify-between gap-3" style={{ borderBottom: `1px dotted ${rule}`, paddingBottom: 4 }}>
                      <SmallCaps style={{ color: muted }}>{f.label}</SmallCaps>
                      <span style={{ fontFamily: fontBody, fontSize: "0.85rem", color: ink, textAlign: "right" }}>
                        {doc.extracted_data?.[f.key] ?? "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <style>{`.animate-spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
