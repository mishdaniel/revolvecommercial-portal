import { NextResponse } from "next/server";
import { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } from "@/lib/supabase/config";
import { sendEmail, passwordResetEmail, appBaseUrl } from "@/lib/email";

/**
 * Send a password-reset email — ours, not Supabase's.
 *
 * Supabase's own `resetPasswordForEmail` issues a PKCE link: a ?code= that can
 * only be exchanged by the browser holding the matching code_verifier. Ask for
 * a reset on a phone, open the mail on a laptop, and it fails with "PKCE code
 * verifier not found in storage" — which is most of how people actually read
 * email.
 *
 * So we mint the link ourselves through the admin API, which hands back a
 * `hashed_token`. That verifies server-side with verifyOtp and carries no
 * browser state at all, so it works wherever it is opened.
 *
 * Always answers 200 regardless of whether the address exists: a different
 * response for a registered address turns this into a way to discover who has
 * an account.
 */
export async function POST(req: Request) {
  const { email } = (await req.json().catch(() => ({}))) as { email?: string };
  const address = (email ?? "").trim().toLowerCase();

  const ok = NextResponse.json({
    ok: true,
    message: "If that email has an account, a reset link is on its way.",
  });

  if (!address || !address.includes("@")) {
    return NextResponse.json({ error: "Enter your email address." }, { status: 400 });
  }
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Password reset is not configured." },
      { status: 503 },
    );
  }

  const base = appBaseUrl() || new URL(req.url).origin;

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ type: "recovery", email: address }),
    });

    if (!res.ok) {
      // Usually "user not found" — say nothing, for the reason above.
      console.warn(`[reset] generate_link ${res.status} for ${address}`);
      return ok;
    }

    const data = (await res.json()) as {
      hashed_token?: string;
      properties?: { hashed_token?: string };
      user?: { user_metadata?: { display_name?: string } };
    };
    const tokenHash = data.properties?.hashed_token ?? data.hashed_token;
    if (!tokenHash) {
      console.error(`[reset] no hashed_token returned for ${address}`);
      return ok;
    }

    const link =
      `${base}/auth/callback?token_hash=${encodeURIComponent(tokenHash)}` +
      `&type=recovery&next=${encodeURIComponent("/reset-password")}`;

    const msg = passwordResetEmail({
      recipientName: data.user?.user_metadata?.display_name ?? null,
      link,
    });
    await sendEmail({ to: address, ...msg });
  } catch (e) {
    console.error(`[reset] failed for ${address}: ${e instanceof Error ? e.message : e}`);
    return NextResponse.json(
      { error: "Could not send the reset email. Try again shortly." },
      { status: 500 },
    );
  }

  return ok;
}
