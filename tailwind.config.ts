import type { Config } from "tailwindcss";

/**
 * Tema Jantix · Brasa sob controle (jantix.docs/web/theme.ts, RG-22 a RG-27).
 * Grafite e branco são a ordem; a brasa é a faísca. Botão principal é grafite, nunca brasa.
 * Mesmos nomes e valores do tema do app mobile: não use cores soltas fora daqui.
 */
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        signal: {
          100: "#FFF7ED", 200: "#FFEDD5", 400: "#FB923C", 500: "#EA580C",
          600: "#C2410C", 700: "#9A3412", 800: "#7C2D12", 900: "#431407",
        },
        support: {
          ambar: "#92400E", "ambar-bg": "#FEF3C7", green: "#15803D", orange: "#9A3412", "orange-bg": "#FFEDD5",
          red: "#B91C1C", blue: "#1D4ED8", "blue-bg": "#EFF6FF", teal: "#0F766E", tomato: "#B91C1C", yellow: "#D97706",
        },
        gray: {
          100: "#FAFAFA", 200: "#F4F4F5", 300: "#F4F4F5", 400: "#E4E4E7", 450: "#D4D4D8", 500: "#E4E4E7",
          550: "#D4D4D8", 600: "#71717A", 650: "#71717A", 700: "#52525B", 800: "#3F3F46",
        },
        black: { DEFAULT: "#000000", 600: "#3F3F46", 700: "#27272A", 800: "#18181B", 900: "#09090B" },
        // Atalhos semânticos (prefira estes).
        brand: {
          ink: "#18181B", paper: "#FAFAFA", surface: "#FFFFFF", line: "#E4E4E7", muted: "#52525B",
          signal: "#EA580C", "signal-dark": "#FB923C", "signal-text": "#C2410C",
        },
        // Telas grandes (TV): textos de alerta sobre grafite.
        tv: { warn: "#FBBF24", late: "#F87171", ready: "#4ADE80", "ready-line": "#86EFAC", "ready-bg": "#F0FDF4" },
      },
      fontFamily: {
        // Inter no texto e na interface; Baloo 2 ExtraBold nos títulos e números grandes.
        sans: ["var(--font-jx-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-jx-baloo)", "var(--font-jx-inter)", "ui-sans-serif", "sans-serif"],
        "jx-sans": ["var(--font-jx-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        "jx-display": ["var(--font-jx-baloo)", "var(--font-jx-inter)", "ui-sans-serif", "sans-serif"],
      },
      keyframes: {
        "jx-in": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        "jx-in": "jx-in 220ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
