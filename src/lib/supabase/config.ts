// ============================================================================
// Supabase configuration detection.
//
// The whole app degrades gracefully: with no Supabase env vars set, we run in
// DEMO MODE against bundled seed data (the prototype's samples). This lets the
// dev run `npm run dev` and see every screen immediately, and lets Phase 1/2
// be demoed to Mish before the database is provisioned.
// ============================================================================

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

/** True when both public Supabase keys are present. */
export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/** True when the service-role key is present (server jobs / admin routes). */
export function hasServiceRole(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
}
