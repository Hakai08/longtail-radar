import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#07090E",
        panel: "#0B101A",
        panel2: "#0E1522",
        line: "#1A2333",
        fog: "#8B96A8",
        ink: "#E6EDF3",
        neon: "#22D3EE",
        mint: "#34D399",
        ember: "#F87171",
        gold: "#FBBF24",
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
