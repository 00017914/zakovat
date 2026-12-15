/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#10201c",
        lagoon: "#0f766e",
        canal: "#2563eb",
        field: "#16a34a",
        wheat: "#d97706"
      },
      boxShadow: {
        soft: "0 16px 50px rgba(15, 118, 110, 0.10)"
      }
    }
  },
  plugins: []
};
