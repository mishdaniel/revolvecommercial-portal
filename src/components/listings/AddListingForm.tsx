"use client";

// Add a listing manually — now the only intake path. Collapsed by default;
// expands to a field grid. Posts to /api/listings/manual, which approves the
// listing automatically and promotes it into the VIP pool for the chosen month.
import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Loader2, ChevronDown } from "lucide-react";
import { SmallCaps } from "@/components/ui/primitives";
import { ink, cream, paper, gold, rule, muted, good, danger, fontBody } from "@/lib/design/tokens";

const STATES = ["", "QLD", "NSW", "VIC", "SA", "WA", "TAS", "ACT", "NT"];

// 'YYYY-MM' for the current month — the default month a new listing goes under.
function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

const EMPTY = {
  code: "",
  address: "",
  suburb: "",
  state: "",
  price: "",
  net_income: "",
  yield_pct: "",
  asset_class: "",
  source_status: "",
  web_url: "",
  im_url: "",
  client_name: "",
  opportunities: "",
  listing_month: "",
};

export function AddListingForm() {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY, listing_month: currentMonth() });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const set = (k: keyof typeof EMPTY, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/listings/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setBusy(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg({ type: "err", text: data.error ?? "Could not add the listing." });
      return;
    }
    setMsg({ type: "ok", text: `Added ${form.code || form.address || "listing"} — approved into the VIP pool.` });
    setForm({ ...EMPTY, listing_month: currentMonth() });
    startTransition(() => router.refresh());
  }

  return (
    <div className="mb-6" style={{ background: paper, border: `1px solid ${rule}` }}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between"
        style={{ background: "transparent", border: "none", cursor: "pointer", padding: "14px 16px" }}
      >
        <SmallCaps style={{ color: muted }}>
          <span className="inline-flex items-center gap-2">
            <Plus size={14} strokeWidth={1.7} /> Add a listing manually
          </span>
        </SmallCaps>
        <ChevronDown
          size={16}
          style={{ color: muted, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.15s" }}
        />
      </button>

      {open && (
        <form onSubmit={submit} style={{ padding: "0 16px 18px" }}>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Code"><input style={input} value={form.code} onChange={(e) => set("code", e.target.value)} placeholder="e.g. A3210" /></Field>
            <Field label="Month"><input style={input} type="month" value={form.listing_month} onChange={(e) => set("listing_month", e.target.value)} /></Field>
            <Field label="Property type"><input style={input} value={form.asset_class} onChange={(e) => set("asset_class", e.target.value)} placeholder="e.g. Industrial" /></Field>
            <Field label="Status"><input style={input} value={form.source_status} onChange={(e) => set("source_status", e.target.value)} placeholder="e.g. VIP, ASKING" /></Field>

            <Field label="Address" className="sm:col-span-2 lg:col-span-2"><input style={input} value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="e.g. 2 Bronze St, Sumner QLD 4074" /></Field>
            <Field label="State">
              <select style={input} value={form.state} onChange={(e) => set("state", e.target.value)}>
                {STATES.map((s) => <option key={s} value={s}>{s || "—"}</option>)}
              </select>
            </Field>

            <Field label="Price ($)"><input style={input} inputMode="numeric" value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="e.g. 2400000" /></Field>
            <Field label="Net income ($ p.a.)"><input style={input} inputMode="numeric" value={form.net_income} onChange={(e) => set("net_income", e.target.value)} placeholder="optional" /></Field>
            <Field label="Yield (%)"><input style={input} inputMode="decimal" value={form.yield_pct} onChange={(e) => set("yield_pct", e.target.value)} placeholder="e.g. 6.0" /></Field>

            <Field label="Webpage URL"><input style={input} value={form.web_url} onChange={(e) => set("web_url", e.target.value)} placeholder="https://…" /></Field>
            <Field label="IM URL"><input style={input} value={form.im_url} onChange={(e) => set("im_url", e.target.value)} placeholder="https://…" /></Field>
            <Field label="Client"><input style={input} value={form.client_name} onChange={(e) => set("client_name", e.target.value)} placeholder="optional" /></Field>

            <Field label="Opportunities" className="sm:col-span-2 lg:col-span-3">
              <textarea style={{ ...input, resize: "vertical" }} rows={2} value={form.opportunities} onChange={(e) => set("opportunities", e.target.value)} placeholder="Opportunities / notes…" />
            </Field>
          </div>

          {msg && (
            <div style={{ marginTop: 12, fontFamily: fontBody, fontSize: "0.82rem", color: msg.type === "ok" ? good : danger }}>
              {msg.text}
            </div>
          )}

          <div className="flex items-center gap-3 mt-4">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2"
              style={{ background: ink, color: cream, padding: "9px 18px", border: "none", fontFamily: fontBody, fontSize: "0.82rem", fontWeight: 500, cursor: "pointer", opacity: busy ? 0.6 : 1 }}
            >
              {busy ? <Loader2 size={14} className="animate-spin" strokeWidth={1.5} /> : <Plus size={14} strokeWidth={1.5} />}
              Add property
            </button>
            <span style={{ fontFamily: fontBody, fontSize: "0.76rem", color: muted, fontStyle: "italic" }}>
              Approved automatically into the VIP pool for the chosen month.
            </span>
          </div>
          <style>{`.animate-spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </form>
      )}
    </div>
  );
}

const input: React.CSSProperties = {
  width: "100%",
  marginTop: 5,
  padding: "8px 10px",
  border: `1px solid ${rule}`,
  background: cream,
  fontFamily: fontBody,
  fontSize: "0.85rem",
  color: ink,
  outline: "none",
};

const Field = ({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) => (
  <div className={className}>
    <div style={{ fontFamily: fontBody, fontSize: "0.68rem", color: muted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{label}</div>
    {children}
  </div>
);
