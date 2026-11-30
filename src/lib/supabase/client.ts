"use client";

// Browser Supabase client (for client components that talk to Supabase
// directly, e.g. realtime). Returns null in demo mode.
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "./config";

export function createClient() {
  if (!isSupabaseConfigured()) return null;
  // Default flow. Password reset no longer depends on it: those links carry
  // a token_hash verified server-side in /auth/callback, not a PKCE code.
  return createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
