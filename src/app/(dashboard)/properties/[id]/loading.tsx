// Instant loading state for the property detail route. Because the page is
// dynamic (per-request Supabase reads), this Suspense fallback renders the
// moment a row is clicked, so navigation feels immediate instead of frozen.
import { paper, rule, cream2 } from "@/lib/design/tokens";

const bar = (w: string, h = 16) => ({
  width: w,
  height: h,
  background: cream2,
  borderRadius: 3,
});

export default function Loading() {
  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8" aria-busy="true">
      <div style={{ ...bar("120px", 14), marginBottom: 28 }} />
      <div className="grid lg:grid-cols-3 gap-10 mb-10">
        <div className="lg:col-span-2 space-y-4">
          <div style={bar("180px", 12)} />
          <div style={bar("70%", 44)} />
          <div style={bar("40%", 16)} />
          <div style={{ ...bar("90%", 16), marginTop: 24 }} />
          <div style={bar("80%", 16)} />
        </div>
        <div style={{ background: paper, border: `1px solid ${rule}`, padding: "28px 26px", minHeight: 220 }} />
      </div>
      <div style={{ borderTop: `1px solid ${rule}`, paddingTop: 40 }} className="grid lg:grid-cols-3 gap-10">
        <div className="space-y-3">
          <div style={bar("140px", 26)} />
          <div style={bar("100%", 14)} />
        </div>
        <div className="lg:col-span-2 space-y-3">
          <div style={bar("60%", 16)} />
          <div style={bar("100%", 90)} />
        </div>
      </div>
    </div>
  );
}
