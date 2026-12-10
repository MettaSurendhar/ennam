import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // `npm run dev` serves the UI on :5173; the API runs separately (`cd server && npm run dev`) on :3000.
  // ENNAM_API points it at another server, to run a second branch side by side.
  server: { proxy: { "/api": loadEnv(mode, ".", "ENNAM_").ENNAM_API ?? "http://localhost:3000" } },
}));
