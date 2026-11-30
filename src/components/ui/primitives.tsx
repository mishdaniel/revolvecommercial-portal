// ============================================================================
// UI primitives — ported verbatim from the prototype's PRIMITIVES section.
// Pure presentational; safe in both server and client components.
// ============================================================================

import React from "react";
import {
  ink,
  cream,
  paper,
  gold,
  rule,
  muted,
  fontBody,
  fontMono,
  verdictPalette,
} from "@/lib/design/tokens";

export const SmallCaps = ({
  children,
  style,
  className = "",
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) => (
  <span
    className={`uppercase tracking-widest ${className}`}
    style={{
      fontSize: "0.6875rem",
      letterSpacing: "0.18em",
      fontWeight: 500,
      ...style,
    }}
  >
    {children}
  </span>
);

export const Rule = ({ style }: { style?: React.CSSProperties }) => (
  <div style={{ height: 1, background: rule, width: "100%", ...style }} />
);

export const Stat = ({
  label,
  value,
  sub,
  accent,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  accent?: string;
}) => (
  <div className="py-3">
    <div
      style={{
        color: muted,
        fontSize: "0.7rem",
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        fontFamily: fontBody,
      }}
    >
      {label}
    </div>
    <div
      style={{
        fontFamily: fontMono,
        fontSize: "1.5rem",
        color: accent || ink,
        fontWeight: 500,
        marginTop: 4,
        letterSpacing: "-0.02em",
      }}
    >
      {value}
    </div>
    {sub && (
      <div style={{ color: muted, fontSize: "0.75rem", fontFamily: fontBody, marginTop: 2 }}>
        {sub}
      </div>
    )}
  </div>
);

export const Score = ({ value, max = 5 }: { value: number; max?: number }) => {
  const filled = Math.round(value * 2) / 2;
  return (
    <div className="flex items-center gap-1.5">
      {[...Array(max)].map((_, i) => {
        const idx = i + 1;
        const isFull = filled >= idx;
        const isHalf = !isFull && filled >= idx - 0.5;
        return (
          <div
            key={i}
            style={{
              width: 6,
              height: 18,
              background: isFull
                ? gold
                : isHalf
                  ? `linear-gradient(to top, ${gold} 50%, ${rule} 50%)`
                  : rule,
              borderRadius: 1,
            }}
          />
        );
      })}
      <span
        style={{
          fontFamily: fontMono,
          fontSize: "0.85rem",
          color: ink,
          marginLeft: 6,
          fontWeight: 500,
        }}
      >
        {value.toFixed(1)}
      </span>
    </div>
  );
};

export const Verdict = ({ verdict }: { verdict: string }) => {
  const palette = verdictPalette(verdict);
  return (
    <span
      className="inline-flex items-center"
      style={{
        fontFamily: fontBody,
        fontSize: "0.7rem",
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        padding: "4px 10px",
        background: palette.bg,
        color: palette.color,
        border: `1px solid ${palette.border}`,
        fontWeight: 600,
      }}
    >
      {verdict}
    </span>
  );
};

// Raw spreadsheet status (VIP, ASKING, SOLD, UNDER OFFER, ...). Shown as-is per
// ReadmeV2 — a neutral chip, distinct from the AI Verdict palette.
export const StatusChip = ({ status }: { status: string }) => (
  <span
    className="inline-flex items-center"
    style={{
      fontFamily: fontBody,
      fontSize: "0.7rem",
      letterSpacing: "0.14em",
      textTransform: "uppercase",
      padding: "4px 10px",
      background: ink,
      color: cream,
      border: `1px solid ${ink}`,
      fontWeight: 600,
    }}
  >
    {status}
  </span>
);

void paper;
