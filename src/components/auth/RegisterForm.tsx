"use client";

// Free VIP registration form (Page 1 of Funnel 1 — call 2026-09-09). Mirrors the
// Kartra opt-in form field-for-field (first name, last name, phone, email +
// consent) so the Kartra page's button can simply point here.
//
// Plus a password of their own choosing: on success we sign them in with it
// immediately and land them on the VIP list, rather than bouncing them to a
// login screen to retype what they just entered.
import React, { useState } from "react";
import Link from "next/link";
import { User, Phone, Mail, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SmallCaps } from "@/components/ui/primitives";
import {
  ink,
  cream,
  gold,
  goldLight,
  muted,
  fontDisplay,
  fontBody,
} from "@/lib/design/tokens";

type Field = "firstName" | "lastName" | "phone" | "email" | "password";

export function RegisterForm() {
  const [values, setValues] = useState<Record<Field, string>>({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    password: "",
  });
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set(field: Field, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, consent }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setBusy(false);
        setError(body.error ?? "Signup failed. Please try again.");
        return;
      }
      // Account created — sign in with their chosen password and open the list.
      const supabase = createClient();
      if (supabase) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: values.email.trim().toLowerCase(),
          password: values.password,
        });
        if (signInError) {
          setBusy(false);
          setError("Account created — check your email for your login details.");
          return;
        }
      }
      window.location.assign("/vip?welcome=1");
    } catch {
      setBusy(false);
      setError("Something went wrong. Please try again.");
    }
  }

  const fields: { key: Field; label: string; type: string; icon: React.ReactNode }[] = [
    { key: "firstName", label: "First name...", type: "text", icon: <User size={20} /> },
    { key: "lastName", label: "Last name...", type: "text", icon: <User size={20} /> },
    { key: "phone", label: "Phone number...", type: "tel", icon: <Phone size={20} /> },
    { key: "email", label: "Your Email", type: "email", icon: <Mail size={20} /> },
    { key: "password", label: "Choose a password...", type: "password", icon: <Lock size={20} /> },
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
          {/* Pitch — mirrors the Kartra opt-in copy. */}
          <div>
            <img
              src="/revolve-logo.png"
              alt="Revolve Commercial"
              style={{ height: 36, width: "auto", display: "block", marginBottom: 22 }}
            />
            <SmallCaps style={{ color: goldLight }}>Free VIP list</SmallCaps>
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
              Get Australia&rsquo;s hottest commercial property deals,{" "}
              <span style={{ fontStyle: "italic", color: goldLight }}>before anyone else.</span>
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
              Every month we review 1,000+ commercial listings, hand-pick the best
              cash-flow deals, and send them straight to your inbox. Free.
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
            {fields.map((f) => (
              <label key={f.key} style={{ position: "relative", display: "block" }}>
                <input
                  type={f.type}
                  required
                  value={values[f.key]}
                  onChange={(e) => set(f.key, e.target.value)}
                  placeholder={f.label}
                  aria-label={f.label.replace("...", "")}
                  minLength={f.key === "password" ? 8 : undefined}
                  autoComplete={f.key === "password" ? "new-password" : undefined}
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

            <div
              style={{
                fontFamily: fontBody,
                fontSize: "0.75rem",
                color: "rgba(245,241,234,0.5)",
                marginTop: -6,
              }}
            >
              At least 8 characters. You will use this to sign in.
            </div>

            {error && (
              <div style={{ fontFamily: fontBody, fontSize: "0.82rem", color: "#F0A9A0" }}>
                {error}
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
              {busy ? "Setting up your access…" : "Send Me The VIP List"}
            </button>

            <label
              style={{
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
                fontFamily: fontBody,
                fontSize: "0.82rem",
                color: "rgba(245,241,234,0.75)",
                lineHeight: 1.5,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                required
                style={{ marginTop: 3, accentColor: gold }}
              />
              <span>I agree to receive the VIP list and accept the Terms and Privacy Policy.</span>
            </label>

            <div
              style={{
                textAlign: "center",
                fontFamily: fontBody,
                fontSize: "0.78rem",
                color: muted,
                marginTop: 4,
              }}
            >
              Already a member?{" "}
              <Link href="/login?switch=1" style={{ color: goldLight, textDecoration: "underline" }}>
                Sign in
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
