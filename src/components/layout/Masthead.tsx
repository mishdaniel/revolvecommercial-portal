// Masthead — ported from the prototype. Server component.
import Image from "next/image";
import { SmallCaps } from "@/components/ui/primitives";
import { ink, cream, gold, muted, fontDisplay, fontMono } from "@/lib/design/tokens";

export function Masthead({ today }: { today: string }) {
  return (
    <div style={{ borderBottom: `2px solid ${ink}`, background: cream }}>
      <div className="max-w-7xl mx-auto px-6 lg:px-10 py-5 flex items-end justify-between">
        <div>
          <SmallCaps style={{ color: muted }}>Brisbane &middot; Established MMXVII</SmallCaps>
          <div
            style={{
              fontFamily: fontDisplay,
              fontSize: "2.25rem",
              color: ink,
              lineHeight: 1,
              letterSpacing: "-0.02em",
              marginTop: 4,
              fontWeight: 500,
            }}
          >
            <Image
              src="/revolve-logo.png"
              alt="Revolve Commercial — where wealth revolves around your orbit"
              width={1513}
              height={302}
              priority
              style={{ height: 38, width: "auto", maxWidth: "100%" }}
            />
          </div>
        </div>
        <div className="hidden md:block text-right">
          <SmallCaps style={{ color: muted }}>Intelligence Desk</SmallCaps>
          <div style={{ fontFamily: fontMono, fontSize: "0.8rem", color: ink, marginTop: 4 }}>
            {today}
          </div>
        </div>
      </div>
    </div>
  );
}
