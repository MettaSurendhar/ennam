import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // `npm run dev` serves the UI on :5173; the API runs separately (`cd server && npm run dev`) on :3000.
  server: { proxy: { "/api": "http://localhost:3000" } },
});
