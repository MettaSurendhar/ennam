import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installFakeSpeech } from "./fakeSpeech";

// Start to end, across two devices (REHEARSAL.md §9.1): a talk of your own is rehearsed in one
// browser, its run and report are saved, and the other browser opens the same report through
// "Use on another device". With no keys, the report comes from what the browser heard.
const here = path.dirname(fileURLToPath(import.meta.url));
const talk = JSON.parse(fs.readFileSync(path.resolve(here, "../../server/src/seed/ennam-talk.json"), "utf8")) as { flow: { segments: { text: string }[] } };
const opening = talk.flow.segments[0]!.text.replace(/[*~]/g, "").replace(/\s\/\/?\s/g, " ").replace(/\s+/g, " ").trim();

test("a run on your own talk is saved, and its report opens on another device", async ({ browser }) => {
  test.setTimeout(90_000);
  const laptop = await (await browser.newContext()).newPage();
  await installFakeSpeech(laptop, [opening]);
  await laptop.goto("/#/talk/demo-ennam-pitch/draft");
  await laptop.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(laptop.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Type", exact: true })).toBeVisible();
  const talkUrl = laptop.url().replace(/\/draft.*$/, "");

  await laptop.goto(`${talkUrl}/rehearse`);
  await laptop.getByRole("button", { name: "Start rehearsal" }).click();
  await expect(laptop.locator(".w.ok", { hasText: "English" })).toBeVisible({ timeout: 10_000 });
  await laptop.getByRole("button", { name: /Stop and score/ }).click();
  await expect(laptop).toHaveURL(/\/report$/);
  const score = await laptop.locator(".ring b").innerText();
  const eyebrow = await laptop.locator(".rp-hero .eyebrow").first().innerText();
  expect(eyebrow).toMatch(/run 2/i); // after the copied sample run (the demo's, 52)

  await laptop.getByRole("button", { name: "More" }).click();
  await laptop.getByRole("button", { name: "Use on another device" }).click();
  const link = await laptop.getByRole("textbox", { name: "Link to your talks" }).inputValue();

  const phone = await (await browser.newContext()).newPage();
  await phone.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await phone.getByRole("button", { name: "Yes, use them here" }).click();
  await phone.goto(`${talkUrl.replace(/^https?:\/\/[^/]+/, "")}/report`);
  await expect(phone.locator(".ring b")).toHaveText(score);
  await expect(phone.getByText("Opened from your saved runs")).toBeVisible();
  await expect(phone.locator(".rv-part", { hasText: "Part 2" }).locator(".rv-miss").first()).toBeVisible();
  await expect(phone.locator(".tb")).toHaveCount(2); // the trend: the sample's 52 and this run
});
