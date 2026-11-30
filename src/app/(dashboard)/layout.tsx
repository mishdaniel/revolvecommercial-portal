import { Masthead } from "@/components/layout/Masthead";
import { TopNav } from "@/components/layout/TopNav";
import { getPendingCount, isDemoMode } from "@/lib/data/repository";
import { ink, cream, paper, gold, rule, muted, fontBody, fontDisplay } from "@/lib/design/tokens";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pendingCount = await getPendingCount();
  const today = new Date().toLocaleDateString("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div style={{ minHeight: "100vh", background: cream, fontFamily: fontBody, color: ink }}>
      <Masthead today={today} />
      <TopNav pendingCount={pendingCount} />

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
          DEMO MODE · seeded sample data · set Supabase env vars to switch to the live database
        </div>
      )}

      {children}

      <footer style={{ borderTop: `1px solid ${rule}`, background: paper, marginTop: 60 }}>
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8 flex items-center justify-between flex-wrap gap-4">
          <div style={{ fontFamily: fontDisplay, fontSize: "1rem", color: ink, fontWeight: 500 }}>
            Revolve <span style={{ fontStyle: "italic", color: gold }}>Commercial</span>
          </div>
          <div style={{ fontFamily: fontBody, fontSize: "0.78rem", color: muted, fontStyle: "italic" }}>
            Internal platform &middot; Not investment advice
          </div>
        </div>
      </footer>
    </div>
  );
}
