import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#effaf7", 100: "#d7f2e8", 200: "#b2e4d2", 300: "#81cfb6",
          400: "#4ab195", 500: "#2c9479", 600: "#1e7661", 700: "#1a5f4f",
          800: "#184d41", 900: "#144037", 950: "#0a241f",
        },
        sand: { 50: "#fbf7ef", 100: "#f4ead6", 200: "#e8d3ac" },
      },
      fontFamily: {
        sans: ["ui-sans-system", "system-ui", "Segoe UI", "Tahoma", "Arial", "sans-serif"],
      },
      boxShadow: {
        soft: "0 2px 24px -6px rgb(20 64 55 / 0.12)",
        lift: "0 16px 40px -16px rgb(20 64 55 / 0.28)",
        glow: "0 8px 24px -8px rgb(30 118 97 / 0.55)",
      },
      animation: {
        "fade-up": "fadeUp .45s cubic-bezier(.22,.8,.35,1) both",
        pop: "pop .18s ease-out both",
      },
      keyframes: {
        fadeUp: {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        pop: {
          from: { transform: "scale(.97)" },
          to: { transform: "scale(1)" },
        },
      },
    },
  },
  plugins: [],
};
export default config;
