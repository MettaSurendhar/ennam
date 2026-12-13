import { test, expect } from "@playwright/test";
import { withFlag } from "./sampleTalk";

// Every screen's controls do something (the mock's layout, built for real).
test("Draft shows the talk on the thread, with its checks and flags", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await withFlag(page);
  await page.goto("/#/talk/demo-ennam-pitch/draft");
  await expect(page.locator(".role[data-r='Hook']")).toHaveText("Hook");
  await expect(page.locator(".role[data-r='Close']")).toHaveText("Close");
  await expect(page.locator(".prose .kt").first()).toBeVisible();
  const panel = page.getByRole("complementary", { name: "Talk check" });
  await expect(panel).toContainText("4/4");
  await expect(panel.locator(".checks li")).toHaveCount(4);
  await page.locator(".flag").first().click();
  await expect(page.getByRole("dialog", { name: "Check before presenting" })).toContainText("Check this claim");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByRole("region", { name: "Change the talk" })).toContainText("This sample is read only.");
  await page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Practise the flow" }).click();
  await expect(page).toHaveURL(/\/flow$/);
});

test("Flow switches to key words, opens the legend, and starts rehearsal", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#/talk/demo-ennam-pitch/flow");
  await expect(page.locator(".paper .st").first()).toBeVisible();
  await page.getByRole("button", { name: "Key words" }).click();
  await expect(page.locator(".lines.key").first()).toBeVisible();
  await page.getByRole("button", { name: "What the marks mean" }).click();
  const legend = page.getByRole("dialog", { name: "What the marks mean" });
  await expect(legend).toContainText("How the score works");
  await expect(legend).toContainText("never your voice or your words");
  await legend.getByRole("button", { name: "Close" }).click();
  await page.getByRole("complementary", { name: "How to read the marks" }).getByRole("button", { name: /Start rehearsal/ }).click();
  await expect(page).toHaveURL(/\/rehearse$/);
  await expect(page.getByRole("button", { name: "Start rehearsal" })).toBeVisible();
});

test("Report stays locked until a run, and the sample's run opens it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  const steps = page.getByRole("navigation", { name: "Steps" });
  await expect(steps.getByRole("button", { name: "Report" })).toBeDisabled();

  await page.goto("/#/talk/demo-ennam-pitch/prepare");
  await steps.getByRole("button", { name: "Report" }).click();
  await expect(page).toHaveURL(/\/report$/);
  await expect(page.locator(".ring b")).toHaveText("52");
});

test("a sample can be duplicated, renamed, found on Home and deleted with Undo", async ({ page }) => {
  await page.goto("/#/talk/demo-ennam-pitch/prepare");
  await page.getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(page.locator(".proto")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Type", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Talk title" }).fill("My final review");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "My final review" })).toBeVisible();

  await page.getByRole("link", { name: "Ennam, all talks" }).click();
  const card = page.locator(".talk-card", { hasText: "My final review" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Delete My final review" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".talk-card", { hasText: "My final review" })).toBeVisible();
});

test("a new talk opens Prepare, and drafting without a key says so", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await expect(page.getByRole("heading", { name: "Your brief" })).toBeVisible();
  await page.getByRole("button", { name: "Type" }).click();
  await page.getByRole("textbox", { name: "Your brief" }).fill("Team update ku two minute talk venum. Namma sprint la login and payment retry finish pannom.");
  await page.getByRole("button", { name: "Save brief" }).click();
  await expect(page.locator(".bubble.you")).toContainText("Tamil or Tanglish");
  await page.getByRole("button", { name: /Draft my talk/ }).click();
  await expect(page.getByRole("alert")).toContainText("No AI key is set");
});

test("Prepare's profile chips set the talk, and Draft my talk sends them (K3)", async ({ page }) => {
  let sent: Record<string, unknown> | null = null;
  await page.route("**/api/sessions/*/generate", async (route) => {
    sent = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 503, json: { error: { code: "KEY_NOT_SET", message: "No AI key is set." } } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await page.getByRole("button", { name: "Type" }).click();
  await page.getByRole("textbox", { name: "Your brief" }).fill("Principal kitta namma QR attendance app pathi oru one minute talk venum. Sixty students vechu class la test pannom, proxy illa.");
  await page.getByRole("button", { name: "Save brief" }).click();
  await expect(page.locator(".bubble.you")).toContainText("Tamil or Tanglish");

  const types = page.getByRole("group", { name: "What kind of talk" });
  await types.getByRole("button", { name: "Client or leadership talk" }).click();
  await expect(types.getByRole("button", { name: "Client or leadership talk" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("textbox", { name: "Who will listen" })).toHaveValue("leadership");
  await expect(page.getByRole("group", { name: "Style" }).getByRole("button", { name: "Business" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "How long" }).getByRole("button", { name: "2:00" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("textbox", { name: "Who will listen" }).fill("the college principal");
  await page.getByRole("group", { name: "How long" }).getByRole("button", { name: "1:00" }).click();
  const terms = page.getByRole("group", { name: "Must-say terms" });
  for (const term of ["proxy attendance", "60 students", "typo"]) {
    await terms.getByRole("button", { name: "Add term" }).click();
    await page.getByRole("textbox", { name: "New must-say term" }).fill(term);
    await page.keyboard.press("Enter");
  }
  await terms.getByRole("button", { name: "Remove typo" }).click();
  await expect(terms.locator(".chip.term")).toHaveText(["proxy attendance", "60 students"]);

  await page.getByRole("button", { name: /Draft my talk/ }).click();
  await expect(page.getByRole("alert")).toContainText("No AI key is set");
  expect(sent).toMatchObject({
    target_seconds: 60,
    language: "ta",
    key_terms: ["proxy attendance", "60 students"],
    profile: { talk_type: "client_talk", audience: "the college principal", jargon: "business", target_seconds: 60 },
  });
});

test("material: a text file is read for the draft, and can be removed (K1)", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await page.getByRole("button", { name: "Add files" }).click();
  await expect(page.getByRole("heading", { name: "Material", exact: true })).toBeVisible();
  await page.getByLabel("Add material").setInputFiles({
    name: "priya-resume.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Priya S. B.Sc. Computer Science, Madurai. Built an inventory app in Flutter; 12 shops use it daily."),
  });
  const row = page.locator(".file", { hasText: "priya-resume.txt" });
  await expect(row).toContainText("Ennam read 17 words");
  await expect(page.getByText("It uses only these facts and what you tell it.")).toBeVisible();

  await page.getByLabel("Add material").setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await expect(page.getByRole("alert")).toContainText("Ennam can't read logo.svg");

  await row.getByRole("button", { name: "Remove priya-resume.txt" }).click();
  await expect(row).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Drop files here or choose/ })).toBeVisible();
});

test("material: a sample talk is read only", async ({ page }) => {
  await page.goto("/#/talk/demo-ennam-pitch/prepare");
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Material", exact: true })).toBeVisible();
  await expect(page.getByText("No files for this sample.")).toBeVisible();
  await expect(page.getByLabel("Add material")).toHaveCount(0);
});

test("the chips take your own talk type, any length and a style note (K3 chips)", async ({ page }) => {
  let sent: Record<string, unknown> | null = null;
  await page.route("**/api/sessions/*/generate", async (route) => {
    sent = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 503, json: { error: { code: "KEY_NOT_SET", message: "No AI key is set." } } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await page.getByRole("button", { name: "Type" }).click();
  await page.getByRole("textbox", { name: "Your brief" }).fill("Viva ku answer venum. Namma thesis la crop disease detection CNN la pannom, 91 percent accuracy vandhuchu.");
  await page.getByRole("button", { name: "Save brief" }).click();

  await page.getByRole("group", { name: "What kind of talk" }).getByRole("button", { name: "Something else…" }).click();
  await page.getByRole("textbox", { name: "What kind of talk, in your words" }).fill("viva answer");
  await page.getByRole("textbox", { name: "Who will listen" }).fill("external examiner");
  await page.getByRole("textbox", { name: "Anything about the style" }).fill("calm and confident");
  await page.getByRole("group", { name: "How long" }).getByRole("button", { name: "Other…" }).click();
  await page.getByRole("spinbutton", { name: "Length in minutes" }).fill("2.5");
  await expect(page.getByText("minutes · 2:30 · 1 to 5")).toBeVisible();

  await page.getByRole("button", { name: /Draft my talk/ }).click();
  await expect(page.getByRole("alert")).toContainText("No AI key is set");
  expect(sent).toMatchObject({
    target_seconds: 150,
    profile: { talk_type: "other", purpose: "viva answer", audience: "external examiner", style_note: "calm and confident", target_seconds: 150 },
  });
});
