// The front page's test build (qa/always-on.spec.ts), pointing at the address that test plays.
import { build } from "vite";

process.env.VITE_API_BASE = "http://localhost:3399";
await build({ build: { outDir: "dist-front", emptyOutDir: true }, logLevel: "warn" });
