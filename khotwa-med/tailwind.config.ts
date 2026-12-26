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
        sans: ["ui-sans-system", "system-ui", "Segoe UI", "Tahoma", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
