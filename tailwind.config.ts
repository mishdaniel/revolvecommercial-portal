import type { Config } from "tailwindcss";

/**
 * Design tokens lifted verbatim from the prototype (app/page.jsx).
 * The prototype is the single source of truth for the editorial visual language.
 */
const config: Config = {
  content: ["./src/**/*.{js,jsx,ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0A1628",
        ink2: "#1B2A41",
        cream: "#F5F1EA",
        cream2: "#EDE6D8",
        paper: "#FAF7F0",
        gold: "#B8893E",
        goldLight: "#D9B567",
        rule: "#D9CFB8",
        muted: "#6B7280",
        danger: "#9B2C2C",
        good: "#2F5D3A",
      },
      fontFamily: {
        display: ["var(--font-sans)", "Montserrat", "sans-serif"],
        body: ["var(--font-sans)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ["var(--font-mono)", "IBM Plex Mono", "ui-monospace", "monospace"],
      },
      maxWidth: {
        "7xl": "80rem",
      },
    },
  },
  plugins: [],
};

export default config;
