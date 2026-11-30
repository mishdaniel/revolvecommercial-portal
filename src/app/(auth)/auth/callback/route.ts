import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from "@/lib/supabase/config";

/**
 * Auth callback — password reset / recovery, magic-link style invites.
 *
 * Supabase can arrive here two ways, and both have to work:
 *
 *   ?code=…                  PKCE. Needs the code_verifier cookie set by the
 *                            browser that STARTED the flow — so a link opened
 *                            in a different browser (requested in one, clicked
 *                            from webmail in another) cannot be exchanged.
 *   ?token_hash=…&type=…     No verifier needed, so it survives being opened
 *                            anywhere. Supabase sends this when the email
 *                            template uses {{ .TokenHash }}.
 *
 * Failures used to redirect to /login with no explanation, which looked exactly
 * like the link having done nothing. They now carry a reason the page shows.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const next = url.searchParams.get("next") ?? "/picks";

  // Supabase's own error, passed straight through (expired link, etc).
  const supabaseError =
    url.searchParams.get("error_description") ?? url.searchParams.get("error");

  const fail = (reason: string) =>
    NextResponse.redirect(
      new URL(`/login?authError=${encodeURIComponent(reason)}`, url.origin),
    );

  if (supabaseError) return fail(supabaseError);
  if (!isSupabaseConfigured()) return fail("Sign-in is not configured.");
  if (!code && !tokenHash) {
    return fail("That link is missing its sign-in token. Request a new one.");
  }

  const response = NextResponse.redirect(new URL(next, url.origin));
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.headers.get("cookie")
          ? parseCookies(request.headers.get("cookie")!)
          : [];
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({
      type: (type as "recovery" | "email" | "invite" | "magiclink") ?? "recovery",
      token_hash: tokenHash,
    });
    if (error) return fail(`${error.message}. Request a new link.`);
    return response;
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code!);
  if (error) {
    // Overwhelmingly this is the cross-browser case: the verifier lives in the
    // browser that asked for the reset, and the link was opened elsewhere.
    return fail(
      "That link could not be verified — it may have expired, already been used, " +
        "or been opened in a different browser from the one that requested it. " +
        "Request a new one and open it in the same browser.",
    );
  }
  return response;
}

function parseCookies(header: string): { name: string; value: string }[] {
  return header.split(";").map((part) => {
    const idx = part.indexOf("=");
    return {
      name: part.slice(0, idx).trim(),
      value: decodeURIComponent(part.slice(idx + 1).trim()),
    };
  });
}
