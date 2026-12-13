import type { Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The sample talk came from a real play of "Watch the demo": it has no flags and no full pauses. Tests of
// those screens change the talk the browser receives (the server's own tests cover the real data).

const SESSION_URL = /\/api\/sessions\/[^/?]+(\?.*)?$/;
type Flow = { flags: unknown[] } & Record<string, unknown>;

async function rewriteTalk(page: Page, change: (flow: Flow) => void, until?: () => boolean): Promise<void> {
  await page.route(SESSION_URL, async (route) => {
    if (route.request().method() !== "GET" || until?.()) return route.continue();
    const response = await route.fetch();
    const body = await response.json() as { latest_flow?: { flow?: Flow } };
    if (body.latest_flow?.flow) change(body.latest_flow.flow);
    await route.fulfill({ response, json: body });
  });
}

export const FLAG = { segment_id: "s3", note: "I said the app records your voice. Check this claim.", quote: "the app records your voice" };

/** One flag, as the code checks would add it; "Looks good" is answered as the server would (routes/ownChanges.test.ts). */
export async function withFlag(page: Page): Promise<void> {
  let dismissed = false;
  await rewriteTalk(page, (flow) => { flow.flags = [FLAG]; }, () => dismissed);
  await page.route("**/api/sessions/*/flags/dismiss", async (route) => {
    dismissed = true;
    await route.fulfill({ status: 201, json: {} });
  });
}

/** The rehearsal engine's fixture talk (a QR attendance review with a full pause after "Good morning."). */
export const studentTalk = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/test-fixtures/student-talk.json"), "utf8")) as { flow: Flow & { segments: { text: string }[] } };

/** The stage and report rehearse the fixture talk instead of the sample's. A sample's runs stay in the browser. */
export async function withStudentTalk(page: Page): Promise<void> {
  await rewriteTalk(page, (flow) => { Object.assign(flow, studentTalk.flow); });
}
