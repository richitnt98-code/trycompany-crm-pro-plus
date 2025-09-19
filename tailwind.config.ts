import type { Config } from "tailwindcss"
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        brand: "#0ea5e9",
        accent: "#22c55e"
      }
    },
  },
  plugins: [],
} satisfies Config