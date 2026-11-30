import "./globals.css";
import type { Metadata } from "next";
import { Montserrat, JetBrains_Mono } from "next/font/google";

// Montserrat is the revolvecommercial.com.au typeface — it's what the public
// site uses for nav, headings, buttons and body — so the portal matches it.
// Loaded with next/font (self-hosted, preloaded) rather than a CSS @import, so
// it renders from first paint instead of flashing a system fallback.
const sans = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-sans",
  display: "swap",
});

// Kept for the figures and codes in the data tables, where tabular alignment
// reads better than a proportional sans. Everything else is Montserrat.
const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Revolve Commercial — VIP Picks Intelligence",
  description:
    "AI-driven commercial property intelligence for Queensland and New South Wales.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
