import { expect, test } from "@playwright/test";

// "Use on another device": the link opens the same talks in another browser, after asking.

test("a talk made in one browser opens in another through the link, and the first can go back", async ({ browser }) => {
  const laptop = await browser.newPage();
  await laptop.goto("/#/talk/demo-student-review/draft");
  await laptop.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(laptop.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Type", exact: true })).toBeVisible();
  const talkUrl = laptop.url();

  await laptop.getByRole("button", { name: "More" }).click();
  await laptop.getByRole("button", { name: "Use on another device" }).click();
  const link = await laptop.getByRole("textbox", { name: "Link to your talks" }).inputValue();
  expect(link).toMatch(/#\/link\/[A-Za-z0-9-]{8,64}$/);

  const phone = await (await browser.newContext()).newPage();
  await phone.goto(talkUrl);
  await expect(phone.getByRole("alert")).toBeVisible();
  await phone.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await expect(phone.getByRole("heading", { name: "Your talks from another device" })).toBeVisible();
  await phone.getByRole("button", { name: "Yes, use them here" }).click();
  await expect(phone).toHaveURL(/#\/$/);
  await phone.goto(talkUrl);
  await expect(phone.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Type", exact: true })).toBeVisible();

  await phone.getByRole("button", { name: "More" }).click();
  await phone.getByRole("button", { name: "Use on another device" }).click();
  await phone.getByRole("button", { name: "Back to this browser's own talks" }).click();
  await expect(phone).toHaveURL(/#\/$/);
  await phone.goto(talkUrl);
  await expect(phone.getByRole("alert")).toBeVisible();
});

test("a link that isn't a key goes home", async ({ page }) => {
  await page.goto("/#/link/not%20a%20key");
  await expect(page).toHaveURL(/#\/$/);
});
