// ============================================================================
// Auth helpers. In demo mode there is no real session — we return a synthetic
// admin user so every screen is usable. In live mode we read the Supabase
// session and the user's role from user_profiles.
// ============================================================================

import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "@/lib/data/repository";
import type { Role } from "@/lib/types";

export interface AppUser {
  id: string;
  email: string | null;
  displayName: string | null;
  role: Role;
}

const DEMO_USER: AppUser = {
  id: "demo-admin",
  email: "demo@revolvecommercial.com.au",
  displayName: "Mish Daniel (demo)",
  role: "admin",
};

export async function getCurrentUser(): Promise<AppUser | null> {
  if (isDemoMode()) return DEMO_USER;

  const supabase = createClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("display_name, role")
    .eq("id", user.id)
    .maybeSingle();

  return {
    id: user.id,
    email: user.email ?? null,
    displayName: (profile?.display_name as string) ?? user.email ?? null,
    role: ((profile?.role as Role) ?? "staff") as Role,
  };
}

export function isManager(role: Role | undefined): boolean {
  return role === "admin" || role === "management";
}

/** Internal staff/managers who use the admin tool (vs member-facing VIP tiers). */
export function isInternal(role: Role | undefined): boolean {
  return role === "admin" || role === "management" || role === "staff";
}

/** Any VIP member tier (free or elite). */
export function isVip(role: Role | undefined): boolean {
  return role === "free_vip" || role === "elite_vip";
}

/** Elite (paid) members — full property info, links and AI reports. */
export function isElite(role: Role | undefined): boolean {
  return role === "elite_vip";
}
