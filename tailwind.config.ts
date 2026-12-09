import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        border: "var(--border)",
        panel: "var(--panel)",
        "panel-header": "var(--panel-header)",
        pulse: {
          cyan: "#00F0FF",
          emerald: "#10B981",
          rose: "#F43F5E",
          amber: "#F59E0B",
          violet: "#8B5CF6",
          dark: "#080B10",
          card: "#0E131F",
          border: "#1C2538",
        },
      },
      fontFamily: {
        mono: [
          "JetBrains Mono",
          "Fira Code",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      keyframes: {
        "pulse-glow": {
          "0%, 100%": { opacity: "1", filter: "drop-shadow(0 0 8px rgba(0, 240, 255, 0.6))" },
          "50%": { opacity: "0.4", filter: "drop-shadow(0 0 2px rgba(0, 240, 255, 0.2))" },
        },
        "radar-sweep": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
      },
      animation: {
        "pulse-glow": "pulse-glow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "radar-sweep": "radar-sweep 8s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
