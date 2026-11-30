// ============================================================================
// Prompt builders for the learning system (brief section 4.2 / 4.4).
// The scoring prompt follows the suggested structure in the brief, with the
// length/phrasing rules stated in plain English (structured output does not
// enforce them — the FloScale note).
// ============================================================================

import type { IncomingListing, DecisionRecord, PreferenceProfile } from "@/lib/types";
import { fmtCurrency, fmtPct } from "@/lib/format";

function listingSummary(l: Partial<IncomingListing>): string {
  const price = l.is_poa ? "POA" : fmtCurrency(l.price ?? 0);
  return [
    `${l.suburb ?? "?"}, ${l.state ?? "?"} — ${l.property_type ?? "?"}`,
    `Price ${price}, stated yield ${fmtPct(l.stated_yield ?? 0)}, NLA ${l.nla ?? "?"}m²`,
    l.opportunities ? `Opportunities: ${l.opportunities}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export const SCORING_SYSTEM = `You are scoring a new commercial property listing against Mish Daniel's proven investment criteria. Mish is a Brisbane-based commercial property buyers agent with 15+ years experience, sourcing investment-grade commercial property in QLD and NSW.

Score conservatively and in Mish's voice. Reference her known preferences explicitly. Rules you MUST follow (these are not enforced by the output schema, so honour them yourself):
- reasoning must be ONE paragraph, MAXIMUM 80 words.
- reasoning must reference at least one specific preference signal or a prior decision.
- Do NOT use the banned filler phrases: "Overall", "In conclusion", "It is important to note", "As an AI".
- Map verdicts to score: 3.6-5.0 => "Likely fit"; 2.6-3.5 => "Borderline"; 0.0-2.5 => "Likely reject".`;

export function buildScoringPrompt(
  listing: IncomingListing,
  recentDecisions: DecisionRecord[],
  profile: PreferenceProfile,
): string {
  const decisionsBlock = recentDecisions
    .slice(0, 30)
    .map(
      (d, i) =>
        `${i + 1}. ${d.suburb ?? "?"} (${d.type ?? d.asset_class ?? "?"}) — ${fmtCurrency(d.price)} @ ${fmtPct(d.yield)} => ${d.decision.toUpperCase()}\n   Reason: "${d.reason}"`,
    )
    .join("\n");

  return `HER PREFERENCE PROFILE (extracted from ${profile.total_decisions} prior decisions):
APPROVES:
${profile.approve_signals.map((s) => `- ${s}`).join("\n")}
REJECTS:
${profile.reject_signals.map((s) => `- ${s}`).join("\n")}

HER MOST RECENT DECISIONS (most relevant first, up to 30 examples):
${decisionsBlock || "(no prior decisions yet)"}

NEW LISTING TO SCORE:
${listingSummary(listing)}

Score this listing. Return the score (0.0-5.0), the verdict, and a one-paragraph reasoning (max 80 words) that references Mish's known preferences.`;
}

// Scoring tool schema (forced structured output).
export const SCORING_SCHEMA = {
  type: "object",
  properties: {
    score: { type: "number", description: "0.0 to 5.0" },
    verdict: {
      type: "string",
      enum: ["Likely fit", "Borderline", "Likely reject"],
    },
    reasoning: {
      type: "string",
      description: "One paragraph, max 80 words, referencing Mish's known preferences.",
    },
  },
  required: ["score", "verdict", "reasoning"],
  additionalProperties: false,
} as const;

// ---------------------------------------------------------------------------
// Preference extraction (brief 4.4 layer 2)
// ---------------------------------------------------------------------------
export const PREFERENCE_SYSTEM = `You analyse a commercial property buyers agent's historical approve/reject decisions and distil her revealed preferences. Be concrete and specific — cite the kinds of yields, asset types, locations, lease structures and covenants she favours or avoids. Each signal must be a single, scannable sentence. Do not invent signals not supported by the decisions.`;

export function buildPreferencePrompt(decisions: DecisionRecord[]): string {
  const block = decisions
    .map(
      (d) =>
        `- ${d.suburb ?? "?"} (${d.type ?? d.asset_class ?? "?"}) ${fmtCurrency(d.price)} @ ${fmtPct(d.yield)} => ${d.decision.toUpperCase()}: "${d.reason}"`,
    )
    .join("\n");

  return `Here are ${decisions.length} of Mish's decisions, each with her reasoning:
${block}

Produce a structured preference profile:
- approve_signals: 4-7 patterns she consistently approves (with rough hit-rate where evident)
- reject_signals: 4-7 patterns she consistently rejects
- edge cases / exceptions worth noting (fold into the most relevant signal)
Be specific and reference yields/asset types/lease structures.`;
}

export const PREFERENCE_SCHEMA = {
  type: "object",
  properties: {
    approve_signals: { type: "array", items: { type: "string" } },
    reject_signals: { type: "array", items: { type: "string" } },
  },
  required: ["approve_signals", "reject_signals"],
  additionalProperties: false,
} as const;

// ---------------------------------------------------------------------------
// Lease extraction (brief 4.6)
// ---------------------------------------------------------------------------
export const LEASE_SYSTEM = `You extract structured data from a commercial lease agreement PDF. Return only what the document states. If a field is not present, return null — never guess. Dates as ISO (YYYY-MM-DD) where possible. WALE as a short phrase like "3.2 years".`;

export const LEASE_SCHEMA = {
  type: "object",
  properties: {
    tenant_name: { type: ["string", "null"] },
    lease_commencement: { type: ["string", "null"] },
    lease_expiry: { type: ["string", "null"] },
    wale_remaining: { type: ["string", "null"] },
    rental_review_type: { type: ["string", "null"], enum: ["CPI", "fixed", "market", null] },
    lease_structure: { type: ["string", "null"], enum: ["net", "gross", null] },
    options_remaining: { type: ["string", "null"] },
    make_good_summary: { type: ["string", "null"] },
    security_details: { type: ["string", "null"] },
  },
  required: ["tenant_name", "lease_expiry"],
  additionalProperties: false,
} as const;
