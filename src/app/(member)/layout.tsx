import Image from "next/image";
import Link from "next/link";
import { getCurrentUser, isElite, isManager } from "@/lib/auth";
import { isDemoMode } from "@/lib/data/repository";
import { SignOutButton } from "@/components/auth/SignOutButton";
import {
  ink,
  cream,
  paper,
  gold,
  rule,
  muted,
  good,
  fontBody,
} from "@/lib/design/tokens";

export const dynamic = "force-dynamic";

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const elite = isElite(user?.role) || isManager(user?.role);

  return (
    <div style={{ minHeight: "100vh", background: cream, fontFamily: fontBody, color: ink }}>
      <header
        style={{
          background: ink,
          color: cream,
          borderBottom: `2px solid ${gold}`,
        }}
      >
        <div className="max-w-6xl mx-auto px-6 lg:px-10 py-4 flex items-center justify-between flex-wrap gap-3">
          <Link href="/vip" style={{ display: "inline-flex", alignItems: "center" }}>
            {/* 1513x302 lockup — height-constrained so the tagline stays legible
                without the mark dominating the bar. */}
            <Image
              src="/revolve-logo.png"
              alt="Revolve Commercial — where wealth revolves around your orbit"
              width={1513}
              height={302}
              priority
              style={{ height: 40, width: "auto", maxWidth: "100%" }}
            />
          </Link>
          <nav className="flex items-center gap-5">
            <Link
              href="/vip"
              style={{
                fontFamily: fontBody,
                fontSize: "0.78rem",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: cream,
                textDecoration: "none",
              }}
            >
              Picks
            </Link>
            <Link
              href={elite ? "/vip/billing" : "/vip/elite"}
              style={{
                fontFamily: fontBody,
                fontSize: "0.78rem",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: elite ? cream : gold,
                textDecoration: "none",
              }}
            >
              {elite ? "Membership" : "Upgrade"}
            </Link>
            <span
              style={{
                fontFamily: fontBody,
                fontSize: "0.66rem",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                padding: "3px 10px",
                borderRadius: 2,
                background: elite ? gold : "transparent",
                color: elite ? ink : cream,
                border: `1px solid ${elite ? gold : "rgba(245,241,234,0.4)"}`,
              }}
            >
              {elite ? "Elite VIP" : "Free VIP"}
            </span>
            <SignOutButton />
          </nav>
        </div>
      </header>

      {isDemoMode() && (
        <div
          style={{
            background: gold,
            color: cream,
            fontFamily: fontBody,
            fontSize: "0.72rem",
            textAlign: "center",
            padding: "6px 12px",
            letterSpacing: "0.06em",
          }}
        >
          DEMO MODE · seeded sample VIP list · set Supabase env vars to switch to the live database
        </div>
      )}

      {children}

      <footer style={{ borderTop: `1px solid ${rule}`, background: paper, marginTop: 60 }}>
        <div className="max-w-6xl mx-auto px-6 lg:px-10 py-8 flex items-center justify-between flex-wrap gap-4">
          <Image
            src="/revolve-logo.png"
            alt="Revolve Commercial"
            width={1513}
            height={302}
            style={{ height: 28, width: "auto", maxWidth: "100%" }}
          />
          <div style={{ fontFamily: fontBody, fontSize: "0.74rem", color: muted, fontStyle: "italic" }}>
            <a href="https://revolvecommercial.com.au" style={{ color: good }}>
              revolvecommercial.com.au
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
