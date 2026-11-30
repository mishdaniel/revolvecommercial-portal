import "./globals.css";

export const metadata = {
  title: "Revolve Commercial — VIP Picks Intelligence",
  description: "AI-driven commercial property intelligence for Queensland and New South Wales.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
