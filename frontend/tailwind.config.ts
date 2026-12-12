import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Plus Jakarta Sans'", "system-ui", "sans-serif"],
        display: ["'Outfit'", "'Plus Jakarta Sans'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      colors: {
        gabay: {
          black: "#000000",
          charcoal: "#1C1C1F",
          "charcoal-hover": "#2A2A2F",
          "sidebar-btn": "#161618",
          "sidebar-border": "#2B2B2F",
          "sidebar-muted": "#A1A1AA",
          "sidebar-section": "#71717A",
          cyan: "#26C2F0",
          "cyan-hover": "#15AEDB",
          cobalt: "#0066FF",
          "cobalt-hover": "#0052CC",
          avatar: "#1D5BFF",
          surface: "#FFFFFF",
          canvas: "#F7F8FA",
          "card-muted": "#F2F3F5",
          border: "#E5E7EB",
          "calendar-bg": "#E3EAF0",
          "calendar-cell": "#C2CED9",
          "calendar-active": "#8C98A4",
          link: "#0B63CE",
          // Semantic status tokens from Figma ACF Tracker
          "status-pending": "#B4690E",
          "status-pending-bg": "#FEF3C7",
          "status-returned": "#C62828",
          "status-returned-bg": "#FEE2E2",
          "status-verified": "#157347",
          "status-verified-bg": "#DCFCE7",
          // Gantt bar accents from Figma Gantt Chart
          "gantt-red": "#FF1E1E",
          "gantt-blue": "#113BFF",
          "gantt-yellow": "#FFE600",
          "gantt-green": "#15E615",
          "gantt-orange": "#FF5400",
          "gantt-pink": "#F70C7B",
        },
      },
      boxShadow: {
        pill: "0 8px 24px rgba(0, 0, 0, 0.22)",
        card: "0 2px 10px rgba(0, 0, 0, 0.04)",
        "card-md": "0 4px 16px rgba(0, 0, 0, 0.07)",
        "kanban-hdr": "0 3px 8px rgba(0, 0, 0, 0.09)",
        "gantt-bar": "0 3px 8px rgba(0, 0, 0, 0.18)",
        "btn-sm": "0 2px 6px rgba(0, 0, 0, 0.16)",
      },
      borderRadius: {
        card: "12px",
        panel: "16px",
      },
    },
  },
  plugins: [],
};

export default config;
