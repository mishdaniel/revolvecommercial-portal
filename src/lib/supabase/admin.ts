import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import WebSocketImpl from "ws";
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, hasServiceRole } from "./config";

// supabase-js constructs a Realtime client on init, which needs a WebSocket. The
// Trigger.dev runtime is Node < 22 (no native WebSocket), so it crashes there
// without one. Provide `ws` as the transport when the runtime has no native
// WebSocket (Vercel/Node 22 has it natively, so we leave that alone). We never
// subscribe, so the socket is never actually opened. SERVER ONLY — admin.ts is
// never bundled for the browser/edge, so importing `ws` here is safe.
const NEEDS_WS = typeof (globalThis as { WebSocket?: unknown }).WebSocket === "undefined";

/**
 * Service-role Supabase client — bypasses RLS. SERVER ONLY.
 * Used by Trigger.dev jobs (scrape, score, extract) and admin operations.
 * Returns null when the service-role key isn't configured (demo mode).
 */
export function createAdminClient() {
  if (!hasServiceRole()) return null;
  return createSupabaseClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
    ...(NEEDS_WS
      ? { realtime: { transport: WebSocketImpl as unknown as never } }
      : {}),
  });
}
