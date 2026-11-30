"use client";

// Top navigation — route-aware version of the prototype's TopNav.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Layers, Brain } from "lucide-react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ink, cream, paper, gold, rule, muted, fontBody, fontMono } from "@/lib/design/tokens";

const TABS = [
  { id: "picks", label: "VIP Picks", icon: Layers, href: "/picks" },
  { id: "approve", label: "Approve Listings", icon: Brain, href: "/approve" },
];

export function TopNav({ pendingCount }: { pendingCount: number }) {
  const pathname = usePathname();

  return (
    <div style={{ borderBottom: `1px solid ${rule}`, background: paper }}>
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              pathname === tab.href ||
              (tab.id === "picks" && pathname.startsWith("/properties"));
            const badge = tab.id === "approve" ? pendingCount : 0;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                className="inline-flex items-center gap-2 relative whitespace-nowrap"
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.85rem",
                  fontWeight: 500,
                  padding: "14px 18px",
                  color: active ? ink : muted,
                  borderBottom: active ? `2px solid ${gold}` : "2px solid transparent",
                  marginBottom: -1,
                  letterSpacing: "0.02em",
                  textDecoration: "none",
                }}
              >
                <Icon size={14} strokeWidth={1.5} />
                {tab.label}
                {badge > 0 && (
                  <span
                    style={{
                      fontFamily: fontMono,
                      fontSize: "0.65rem",
                      background: gold,
                      color: cream,
                      padding: "2px 6px",
                      borderRadius: 10,
                      marginLeft: 4,
                      fontWeight: 600,
                    }}
                  >
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
          </div>
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}
