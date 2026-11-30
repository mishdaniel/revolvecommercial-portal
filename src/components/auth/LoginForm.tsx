"use client";

// Login — Supabase Auth (password + reset), per brief section 8.
// Styled to match the Free VIP opt-in page (/register) so the two front doors are
// one design: dark ground, the same pitch column, the same white fields and
// gold action button. Email + password only — no signup link (new members
// arrive through the Kartra opt-in, which points at /register).
import React, { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Mail, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SmallCaps } from "@/components/ui/primitives";
import {
  ink,
  cream,
  gold,
  goldLight,
  good,
  fontDisplay,
  fontBody,
} from "@/lib/design/tokens";

export function LoginForm() {
  const [mode, setMode] = useState<"password" | "reset">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Arrived via "Already a member? Sign in" (?switch=1) — the visitor wants to
  // enter credentials, so drop any session still held by this browser.
  // Otherwise the middleware would have bounced them straight into the portal.
  const searchParams = useSearchParams();
  const wantsSwitch = searchParams?.get("switch") === "1";
  useEffect(() => {
    if (!wantsSwitch) return;
    const supabase = createClient();
    supabase?.auth.signOut().catch(() => undefined);
  }, [wantsSwitch]);

  // A reset or invite link that could not be verified redirects here with a
  // reason attached — show it, rather than looking as if nothing happened.
  const authError = searchParams?.get("authError");
  useEffect(() => {
    if (authError) setMsg({ type: "err", text: authError });
  }, [authError]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) {
      // Server is in live mode but the browser bundle has no NEXT_PUBLIC_*
      // Supabase keys — usually a production build made before .env.local
      // existed. Restart `npm run dev`, or rebuild for `npm run start`.
      setMsg({
        type: "err",
        text: "Auth isn't available in the browser. Restart the dev server (or rebuild) after adding the NEXT_PUBLIC_SUPABASE_* keys.",
      });
      return;
    }
    setBusy(true);
    setMsg(null);

    try {
      if (mode === "reset") {
        // Our own route, not supabase.auth.resetPasswordForEmail: that issues
        // a PKCE link which only works in the browser that asked for it.
        const res = await fetch("/api/auth/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim().toLowerCase() }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
        };
        setBusy(false);
        setMsg(
          res.ok
            ? {
                type: "ok",
                text:
                  body.message ??
                  "If that email has an account, a reset link is on its way. Check your inbox.",
              }
            : { type: "err", text: body.error ?? "Could not send the reset email." },
        );
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setBusy(false);
        setMsg({ type: "err", text: error.message });
        return;
      }
      // Full-page navigation: guarantees the freshly-set session cookie is on
      // the next request so middleware sees it (a client-side router.push can
      // race the cookie write and bounce back to /login). Members get routed on
      // to /vip by the middleware.
      window.location.assign("/picks");
    } catch (err) {
      setBusy(false);
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Sign-in failed." });
    }
  }

  const linkButton: React.CSSProperties = {
    width: "100%",
    background: "none",
    border: "none",
    color: "rgba(245,241,234,0.7)",
    fontFamily: fontBody,
    fontSize: "0.82rem",
    cursor: "pointer",
    textDecoration: "underline",
    marginTop: 2,
  };

  const fields: {
    key: "email" | "password";
    label: string;
    type: string;
    icon: React.ReactNode;
    value: string;
    set: (v: string) => void;
  }[] = [
    {
      key: "email",
      label: "Your Email",
      type: "email",
      icon: <Mail size={20} />,
      value: email,
      set: setEmail,
    },
    {
      key: "password",
      label: "Password",
      type: "password",
      icon: <Lock size={20} />,
      value: password,
      set: setPassword,
    },
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: ink,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 940 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0,1fr)",
            gap: 40,
            alignItems: "center",
          }}
          className="lg:grid-cols-2"
        >
          {/* Pitch — same column as the opt-in page. */}
          <div>
            <img
              src="/revolve-logo.png"
              alt="Revolve Commercial"
              style={{ height: 36, width: "auto", display: "block", marginBottom: 22 }}
            />
            <SmallCaps style={{ color: goldLight }}>VIP members</SmallCaps>
            <h1
              style={{
                fontFamily: fontDisplay,
                fontSize: "2.6rem",
                lineHeight: 1.15,
                color: cream,
                fontWeight: 500,
                marginTop: 10,
              }}
            >
              Welcome back to{" "}
              <span style={{ fontStyle: "italic", color: goldLight }}>Revolve Commercial.</span>
            </h1>
            <p
              style={{
                fontFamily: fontDisplay,
                fontStyle: "italic",
                fontSize: "1.05rem",
                color: "rgba(245,241,234,0.82)",
                marginTop: 16,
                lineHeight: 1.6,
              }}
            >
              Sign in to see this month&rsquo;s hand-picked commercial deals, with the
              numbers behind them.
            </p>
            <ul
              style={{
                fontFamily: fontBody,
                fontSize: "0.88rem",
                color: "rgba(245,241,234,0.7)",
                marginTop: 22,
                lineHeight: 1.9,
                listStyle: "none",
                padding: 0,
              }}
            >
              <li>Real deals with real numbers: yield, net rent, lease term. Not theory.</li>
              <li>See what a genuine &ldquo;set and forget&rdquo; commercial property looks like.</li>
              <li>No fluff. Just the cherry-picked deals, every month.</li>
            </ul>
            <p
              style={{
                fontFamily: fontBody,
                fontSize: "0.8rem",
                color: goldLight,
                marginTop: 22,
                letterSpacing: "0.04em",
              }}
            >
              Join 1,900+ investors already getting the list.
            </p>
          </div>

          {/* The form. */}
          <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
            {fields
              .filter((f) => f.key === "email" || mode === "password")
              .map((f) => (
                <label key={f.key} style={{ position: "relative", display: "block" }}>
                  <input
                    type={f.type}
                    required
                    value={f.value}
                    onChange={(e) => f.set(e.target.value)}
                    placeholder={f.label}
                    aria-label={f.label}
                    autoComplete={f.key === "email" ? "email" : "current-password"}
                    style={{
                      fontFamily: fontBody,
                      fontSize: "1rem",
                      color: ink,
                      background: "#FFFFFF",
                      border: "none",
                      borderRadius: 8,
                      padding: "18px 52px 18px 20px",
                      width: "100%",
                      boxSizing: "border-box",
                      outline: "none",
                    }}
                  />
                  <span
                    aria-hidden
                    style={{
                      position: "absolute",
                      right: 18,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: ink,
                      display: "flex",
                    }}
                  >
                    {f.icon}
                  </span>
                  <span
                    aria-hidden
                    style={{
                      position: "absolute",
                      right: 6,
                      top: 4,
                      color: "#E23B2E",
                      fontSize: "0.9rem",
                    }}
                  >
                    *
                  </span>
                </label>
              ))}

            {mode === "reset" && (
              <div
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.8rem",
                  color: "rgba(245,241,234,0.6)",
                  marginTop: -6,
                  lineHeight: 1.6,
                }}
              >
                Enter the email you registered with and we will send you a link to set a
                new password.
              </div>
            )}

            {msg && (
              <div
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.82rem",
                  color: msg.type === "ok" ? good : "#F0A9A0",
                }}
              >
                {msg.text}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              style={{
                width: "100%",
                marginTop: 6,
                background: gold,
                boxSizing: "border-box",
                color: "#FFFFFF",
                padding: "20px",
                border: "none",
                borderRadius: 8,
                fontFamily: fontBody,
                fontSize: "1.15rem",
                fontWeight: 700,
                cursor: busy ? "default" : "pointer",
                opacity: busy ? 0.6 : 1,
              }}
            >
              {busy ? "Please wait…" : mode === "reset" ? "Send Reset Link" : "Sign In"}
            </button>

            {/* Reset is its own mode: email only, then back to signing in. */}
            {mode === "reset" ? (
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setMsg(null);
                }}
                style={linkButton}
              >
                Back to sign in
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode("reset");
                  setMsg(null);
                }}
                style={{ ...linkButton, color: "rgba(245,241,234,0.55)", fontSize: "0.8rem" }}
              >
                Forgot your password?
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
