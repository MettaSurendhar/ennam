import { expect, test, type Page } from "@playwright/test";

// K2: after the brief, Ennam fills the profile chips, the must-say terms and the title, and asks what's
// missing. The server is keyless here, so the Understand call is answered by the test, and kept the way
// the server keeps it, so a reload shows the same.

const BRIEF = "Final review ku oru one and half minute talk venum, professors munnadi. Namma QR attendance app pathi. Flutter la build panninom.";
const TITLE = "QR attendance app: final review";
const QUESTIONS = [
  { id: "q1", text: "How much time did the app save per class?", why: "A result makes the review land." },
  { id: "q2", text: "Who built which part?", why: "Professors ask about roles." },
];
const PROFILE = { talk_type: "project_review", audience: "professors", speaker_role: "student", field: "computer science", level: "intermediate", jargon: "technical", target_seconds: 90, hook_style: "auto" };

type Stored = { summary: string; title: string; key_terms: string[]; questions: typeof QUESTIONS; answers: Record<string, string>; skipped: string[]; current: boolean };

async function fakeUnderstand(page: Page): Promise<{ sent: () => Record<string, unknown> | null }> {
  let stored: Stored | null = null;
  let sent: Record<string, unknown> | null = null;
  await page.route(/\/api\/sessions\/[^/]+$/, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const response = await route.fetch();
    const json = await response.json() as { session: { title: string }; understanding?: Stored | null; profile?: unknown };
    if (stored) Object.assign(json, { understanding: stored, profile: PROFILE, session: { ...json.session, title: TITLE } });
    await route.fulfill({ response, json });
  });
  await page.route("**/api/sessions/*/understand", async (route) => {
    stored = { summary: "You want a 90-second project review for professors about your QR attendance app.", title: TITLE, key_terms: ["QR attendance", "Flutter"], questions: QUESTIONS, answers: {}, skipped: [], current: true };
    await route.fulfill({ json: { ...stored, title_applied: true, profile: PROFILE } });
  });
  await page.route("**/api/sessions/*/understanding/answers", async (route) => {
    const body = route.request().postDataJSON() as { answers: Record<string, string>; skipped: string[] };
    stored = { ...stored!, ...body };
    await route.fulfill({ json: body });
  });
  await page.route("**/api/sessions/*/generate", async (route) => {
    sent = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 503, json: { error: { code: "KEY_NOT_SET", message: "No AI key is set." } } });
  });
  return { sent: () => sent };
}

async function saveBrief(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await page.getByRole("button", { name: "Type" }).click();
  await page.getByRole("textbox", { name: "Your brief" }).fill(BRIEF);
  await page.getByRole("button", { name: "Save brief" }).click();
}

test("Ennam reads the brief: summary, title, chips, terms and questions, and the answers go into the draft", async ({ page }) => {
  const fake = await fakeUnderstand(page);
  await saveBrief(page);

  await expect(page.getByText("Here's what I understood")).toBeVisible();
  await expect(page.getByText("You want a 90-second project review")).toBeVisible();
  await expect(page.getByText(/Ennam named the talk/)).toContainText(TITLE);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(TITLE);

  await expect(page.getByRole("group", { name: "What kind of talk" }).getByRole("button", { name: "Project review" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: "Who will listen" })).toHaveValue("professors");
  await expect(page.getByRole("group", { name: "Style" }).getByRole("button", { name: "Technical" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "How long" }).getByRole("button", { name: "1:30" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "Must-say terms" }).locator(".chip.term")).toHaveText(["QR attendance", "Flutter"]);

  const asks = page.getByRole("list", { name: "Ennam asks" });
  await expect(asks.getByRole("listitem")).toHaveCount(2);
  const first = asks.getByRole("listitem").filter({ hasText: QUESTIONS[0]!.text });
  await first.getByRole("button", { name: "Type answer" }).click();
  await first.getByRole("textbox").fill("About ten minutes every class");
  await first.getByRole("button", { name: "Save" }).click();
  await expect(first).toContainText("Noted");
  await asks.getByRole("listitem").filter({ hasText: QUESTIONS[1]!.text }).getByRole("button", { name: "Skip" }).click();
  await expect(page.getByText("1 of 2 answered · all optional")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("list", { name: "Ennam asks" }).getByRole("listitem").first()).toContainText("About ten minutes every class");
  await expect(page.getByText("Skipped. Ennam won't guess this.")).toBeVisible();

  await page.getByRole("button", { name: /Draft my talk/ }).click();
  await expect.poll(() => fake.sent()).not.toBeNull();
  expect(fake.sent()).toMatchObject({
    answers: [{ question: QUESTIONS[0]!.text, answer: "About ten minutes every class" }],
    key_terms: ["QR attendance", "Flutter"],
    profile: { talk_type: "project_review", jargon: "technical", target_seconds: 90 },
  });
});

test("with no key, Ennam says it can't read the brief, and the chips still work by hand", async ({ page }) => {
  await saveBrief(page);
  await expect(page.getByText("No AI key is set, so Ennam can't read the brief.")).toBeVisible();
  await page.getByRole("group", { name: "What kind of talk" }).getByRole("button", { name: "Seminar" }).click();
  await expect(page.getByRole("group", { name: "What kind of talk" }).getByRole("button", { name: "Seminar" })).toHaveAttribute("aria-pressed", "true");
});
