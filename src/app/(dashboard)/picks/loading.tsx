// Instant loading state for the VIP Picks list. Renders immediately on
// navigation (e.g. the "Back to VIP picks" button) while the dynamic page
// re-fetches the property pool server-side.
import { paper, rule, cream2 } from "@/lib/design/tokens";

const bar = (w: string, h = 16) => ({ width: w, height: h, background: cream2, borderRadius: 3 });

export default function Loading() {
  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8" aria-busy="true">
      <div className="space-y-3 mb-8">
        <div style={bar("160px", 12)} />
        <div style={bar("42%", 40)} />
      </div>
      <div style={{ background: paper, border: `1px solid ${rule}` }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="grid items-center"
            style={{
              gridTemplateColumns: "84px minmax(0, 2.4fr) 1fr 1fr 0.9fr 84px 96px",
              padding: "20px",
              borderBottom: i === 7 ? "none" : `1px solid ${rule}`,
              gap: 12,
            }}
          >
            <div style={bar("60px", 14)} />
            <div style={bar("70%", 14)} />
            <div style={bar("50%", 14)} />
            <div style={bar("50%", 14)} />
            <div style={bar("40%", 14)} />
            <div style={bar("30px", 14)} />
            <div style={bar("40px", 14)} />
          </div>
        ))}
      </div>
    </div>
  );
}
