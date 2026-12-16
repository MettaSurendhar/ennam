// Records the server's answers to one play of "Watch the demo" into public/demo/api.json, for the always-on front
// page (src/demo/replay.ts). Run Ennam with no keys, then: npm run demo:answers (E2E_BASE_URL for another address).
// Do it again when the demo's talk or steps change.
import crypto from "node:crypto";
import fs from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
let client = "";
let session = null;
let detail = null;
const steps = [];
const ask = async (path) => (await page.request.get(`${base}${path}`, { headers: { "X-Client-Id": client } })).json();
const scrub = (value) => JSON.parse(JSON.stringify(value).replaceAll(client, "demo-viewer"));

// Each answer is read before the page gets it, so what the talk looks like after each step can't run ahead.
await page.route("**/api/**", async (route) => {
  const request = route.request();
  const path = new URL(request.url()).pathname;
  const response = await route.fetch();
  if (request.method() === "POST" && path === "/api/demo/play") {
    client = request.headers()["x-client-id"];
    session = (await response.json()).session;
    detail = await ask(`/api/sessions/${session.id}`);
  } else if (session && request.method() !== "GET" && path.startsWith(`/api/sessions/${session.id}/`)) {
    const talk = `/api/sessions/${session.id}`;
    steps.push({ on: `${request.method()} ${path.slice(talk.length)}`, status: response.status(), reply: await response.json(), detail: await ask(talk), versions: await ask(`${talk}/versions`) });
  }
  await route.fulfill({ response });
});

await page.goto(base);
await page.getByRole("button", { name: "Watch the demo" }).click();
await page.locator(".demo-bar").waitFor();
await page.locator(".demo-bar").waitFor({ state: "detached", timeout: 240_000 });
await browser.close();
if (!steps.some((s) => s.on === "POST /rehearsals")) throw new Error("The demo stopped before its report: nothing was recorded.");

const script = fs.readFileSync("../server/src/seed/demo-play.json", "utf8").replace(/\r\n/g, "\n");
const from = crypto.createHash("sha256").update(script).digest("hex");
fs.writeFileSync("public/demo/api.json", `${JSON.stringify(scrub({ from, session, detail, steps }))}\n`);
console.log(steps.map((s) => s.on).join("\n"));
