// ============================================================================
// Demo in-memory store. Used only when Supabase is not configured.
//
// Holds a mutable copy of the seed data so the approval flow, confirm toggles
// and financial-input edits persist for the life of the server process. This
// is intentionally process-local (resets on restart) — it exists so the app is
// fully clickable before the database is provisioned.
// ============================================================================

import type {
  Property,
  IncomingListing,
  DecisionRecord,
  FinancialInputs,
  PreferenceProfile,
  DocumentRecord,
  VipPublication,
  PropertyReport,
} from "@/lib/types";
import {
  SEED_PROPERTIES,
  SEED_INCOMING,
  SEED_PAST_DECISIONS,
  SEED_PREFERENCE_PROFILE,
} from "./seed";

interface DemoState {
  properties: Property[];
  incoming: IncomingListing[];
  decisions: DecisionRecord[];
  financial: Record<string, FinancialInputs>;
  documents: Record<string, DocumentRecord[]>;
  preference: PreferenceProfile;
  publications: VipPublication[]; // monthly VIP lists
  reports: Record<string, PropertyReport>; // keyed by property_id
}

// Persist across hot-reloads in dev by stashing on globalThis.
const g = globalThis as unknown as { __revolveDemo?: DemoState };

function init(): DemoState {
  const properties = structuredClone(SEED_PROPERTIES);
  // Seed the current month's VIP list from the demo properties so the
  // member-facing /vip view is populated out of the box.
  const month = new Date().toISOString().slice(0, 7);
  const publications: VipPublication[] = properties.map((p, i) => ({
    id: `pub-${p.id}`,
    month,
    property_id: p.id,
    position: i,
    published_by: "demo-admin",
    published_at: new Date().toISOString(),
  }));
  return {
    properties,
    incoming: structuredClone(SEED_INCOMING),
    decisions: structuredClone(SEED_PAST_DECISIONS),
    financial: {},
    documents: {},
    preference: structuredClone(SEED_PREFERENCE_PROFILE),
    publications,
    reports: {},
  };
}

export function demoStore(): DemoState {
  if (!g.__revolveDemo) g.__revolveDemo = init();
  return g.__revolveDemo;
}
