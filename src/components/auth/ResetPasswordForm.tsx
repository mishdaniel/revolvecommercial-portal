"use client";

// Set a new password. Reached from the recovery link Supabase emails: the link
// hits /auth/callback, which exchanges it for a session and forwards here, so
// this page just needs updateUser() on an already-authenticated request.
//
// Styled to match /register and /login.
import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SmallCaps } from "@/components/ui/primitives";
import { ink, cream, gold, goldLight, good, fontDisplay, fontBody } from "@/lib/design/tokens";

export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  // Establishing the recovery session, whichever way Supabase sends it:
  //
  //   ?code=…            a one-time code to exchange. Not PKCE, so there is
  //                      no verifier to be missing and it works wherever the
  //                      link is opened.
  //   #access_token=…    tokens in the fragment, picked up automatically.
  //
  // Only after both have had their chance is the link treated as spent —
  // deciding too early reported perfectly good links as expired.
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      setHasSession(false);
      return;
    }

    let done = false;
    let timer: number | undefined;
    const accept = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      setHasSession(true);
    };
    const reject = (reason?: string) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      if (reason) setMsg({ type: "err", text: reason });
      setHasSession(false);
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) accept();
    });

    (async () => {
      const code = new URLSearchParams(window.location.search).get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) return reject(`${error.message} Request a new link.`);
        // Clear the code so a refresh does not retry a now-spent one.
        window.history.replaceState({}, "", window.location.pathname);
        return accept();
      }

      const { data } = await supabase.auth.getSession();
      if (data.session) return accept();

      // Nothing yet — the fragment may still be being parsed.
      timer = window.setTimeout(() => reject(), 3000);
    })();

    return () => {
      window.clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setMsg({ type: "err", text: "The two passwords do not match." });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setBusy(false);
      setMsg({ type: "err", text: error.message });
      return;
    }
    // Drop the recovery session, then send them to sign in with the password
    // they just set. Without the signOut, middleware sees an authenticated
    // user on /login and bounces them into the portal; ?switch=1 opts out of
    // that redirect too, so the credential prompt always appears.
    await supabase.auth.signOut();
    window.location.assign("/login?switch=1");
  }

  const field: React.CSSProperties = {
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
  };

  const iconWrap: React.CSSProperties = {
    position: "absolute",
    right: 18,
    top: "50%",
    transform: "translateY(-50%)",
    color: ink,
    display: "flex",
  };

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
      <div style={{ width: "100%", maxWidth: 440 }}>
        <div style={{ textAlign: "center", marginBottom: 26 }}>
<img
            src="/revolve-logo.png"
            alt="Revolve Commercial"
            style={{ height: 36, width: "auto", display: "block", marginBottom: 22 }}
          />
          <SmallCaps style={{ color: goldLight }}>Revolve Commercial</SmallCaps>
          <h1
            style={{
              fontFamily: fontDisplay,
              fontSize: "2.1rem",
              color: cream,
              fontWeight: 500,
              marginTop: 8,
            }}
          >
            Choose a new <span style={{ fontStyle: "italic", color: goldLight }}>password</span>
          </h1>
        </div>

        {hasSession === false ? (
          <p
            style={{
              fontFamily: fontBody,
              fontSize: "0.9rem",
              color: "rgba(245,241,234,0.75)",
              lineHeight: 1.7,
              textAlign: "center",
            }}
          >
            {/* When the exchange returned a reason, show that instead of the
                generic line — "expired" is a guess, Supabase often knows. */}
            {msg?.type === "err" ? msg.text : "This reset link has expired or has already been used."}{" "}
            Request a new one from the{" "}
            <a href="/login?switch=1" style={{ color: goldLight, textDecoration: "underline" }}>
              sign-in page
            </a>
            .
          </p>
        ) : (
          <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
            <label style={{ position: "relative", display: "block" }}>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="New password..."
                aria-label="New password"
                style={field}
              />
              <span aria-hidden style={iconWrap}>
                <Lock size={20} />
              </span>
            </label>

            <label style={{ position: "relative", display: "block" }}>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Confirm new password..."
                aria-label="Confirm new password"
                style={field}
              />
              <span aria-hidden style={iconWrap}>
                <Lock size={20} />
              </span>
            </label>

            <div
              style={{
                fontFamily: fontBody,
                fontSize: "0.75rem",
                color: "rgba(245,241,234,0.5)",
                marginTop: -6,
              }}
            >
              At least 8 characters.
            </div>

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
              disabled={busy || hasSession === null}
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
                opacity: busy || hasSession === null ? 0.6 : 1,
              }}
            >
              {busy ? "Changing…" : "Change Password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
