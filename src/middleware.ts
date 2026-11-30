import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

/**
 * Refreshes the Supabase session cookie on each request and gates the
 * dashboard behind auth. In demo mode (no Supabase) it is a pass-through so the
 * app is usable without logging in.
 */
export async function middleware(request: NextRequest) {
  if (!isSupabaseConfigured()) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // Public routes: login, the free-VIP registration page, and the auth callback (code
  // exchange). The callback must be reachable WITHOUT a session — it's what
  // establishes one.
  const isPublic =
    path.startsWith("/login") ||
    path.startsWith("/register") ||
    path.startsWith("/reset-password") ||
    path.startsWith("/auth");

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Role-aware routing: VIP members (free/elite) only ever see the member portal
  // (/vip); internal staff/managers use the admin tool. The role drives the
  // post-login landing page too.
  let isMember = false;
  if (user) {
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    const role = (profile?.role as string) ?? "staff";
    isMember = role === "free_vip" || role === "elite_vip";
  }

  const home = isMember ? "/vip" : "/picks";

  // A signed-in user visiting /login is sent to their home — no point asking
  // for credentials they have already given. The exception is ?switch=1 (the
  // "Already a member? Sign in" link), which means "let me sign in as someone
  // else": the form is shown and it clears the existing session first.
  const wantsSwitch = request.nextUrl.searchParams.get("switch") === "1";
  if (user && path.startsWith("/login") && !wantsSwitch) {
    const url = request.nextUrl.clone();
    url.pathname = home;
    return NextResponse.redirect(url);
  }
  // Members are confined to the /vip portal; bounce them out of admin routes.
  if (user && isMember && !path.startsWith("/vip") && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/vip";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Run on all routes except static assets and the auth callback.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
