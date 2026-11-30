// ============================================================================
// Design tokens — lifted verbatim from the prototype (app/page.jsx).
// Kept as a TS module so component-level inline styles can reference them,
// matching the prototype's approach. Also mirrored in tailwind.config.ts.
// ============================================================================

export const ink = "#0A1628";
export const ink2 = "#1B2A41";
export const cream = "#F5F1EA";
export const cream2 = "#EDE6D8";
export const paper = "#FAF7F0";
export const gold = "#B8893E";
export const goldLight = "#D9B567";
export const rule = "#D9CFB8";
export const muted = "#6B7280";
export const danger = "#9B2C2C";
export const good = "#2F5D3A";

export const fontDisplay = `var(--font-sans), 'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif`;
export const fontBody = `var(--font-sans), 'Montserrat', -apple-system, BlinkMacSystemFont, sans-serif`;
export const fontMono = `var(--font-mono), 'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace`;

/** Verdict → colour palette, shared by the Verdict pill and queue rows. */
export function verdictPalette(verdict: string) {
  switch (verdict) {
    case "Top Pick":
      return { bg: ink, color: cream, border: ink };
    case "Strong Buy":
    case "Likely fit":
      return { bg: paper, color: good, border: good };
    case "Conditional":
    case "Borderline":
      return { bg: paper, color: gold, border: gold };
    default: // Likely reject and anything else
      return { bg: paper, color: danger, border: danger };
  }
}
