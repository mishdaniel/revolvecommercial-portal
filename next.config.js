/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The opt-in route was renamed /join → /register; keep the old path working
  // in case it has already been handed out.
  async redirects() {
    return [{ source: "/join", destination: "/register", permanent: false }];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.realcommercial.com.au" },
      { protocol: "https", hostname: "**.commercialrealestate.com.au" },
      { protocol: "https", hostname: "**.supabase.co" },
    ],
  },
  // Heavy server-only deps must not be bundled into client/edge output.
  experimental: {
    serverComponentsExternalPackages: ["playwright", "@anthropic-ai/sdk", "ws", "exceljs"],
  },
};

module.exports = nextConfig;
