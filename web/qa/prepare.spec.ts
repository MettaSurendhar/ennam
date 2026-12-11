import { test, expect } from "@playwright/test";

// Prepare, reworked (11 Dec): the brief first, files under "Add files", Type in the dock, the four things Ennam
// listens for folded into the eye once there's a brief, and the title renamed in place.

test("the dock types the brief and goes back to the mic; the card has no Speak/Type toggle", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await expect(page).toHaveURL(/\/prepare$/);
  await expect(page.getByRole("group", { name: "Input" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Export" })).toHaveCount(0);
  await expect(page.locator(".thead [data-tour-target='slides-tab']")).toHaveCount(0);
  await expect(page.getByText("Ennam listens for four things")).toBeVisible();

  const dock = page.getByRole("toolbar", { name: "Your brief and the draft" });
  await dock.getByRole("button", { name: "Type" }).click();
  const typing = page.getByRole("form", { name: "Type your brief" });
  await expect(typing.getByRole("textbox", { name: "Your brief" })).toBeFocused();
  await typing.getByRole("button", { name: "Back to the mic" }).click();
  await expect(dock.getByRole("button", { name: /Draft my talk/ })).toBeVisible();

  await dock.getByRole("button", { name: "Type" }).click();
  await typing.getByRole("textbox", { name: "Your brief" }).fill("Seminar ku three minute talk venum, classmates munnadi, about solar dryers.");
  await typing.getByRole("button", { name: "Save brief" }).click();
  await expect(page.getByText("You said")).toBeVisible();
  await expect(page.getByText("Ennam listens for four things")).toHaveCount(0);
  await page.getByRole("button", { name: "What Ennam listens for" }).click();
  await expect(page.getByText("Ennam listens for four things")).toBeVisible();

  await page.getByRole("button", { name: "Edit the text" }).click();
  await expect(page.getByRole("textbox", { name: "Your brief" })).toHaveValue(/solar dryers/);
});

test("Add files opens the files in the brief's card, and they stay listed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await expect(page.getByLabel("Add material")).toHaveCount(0);
  await page.getByRole("button", { name: "Add files" }).click();
  await page.getByLabel("Add material").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("We tested the dryer with 12 farmers in Thanjavur.") });
  await expect(page.locator(".file", { hasText: "notes.txt" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Files · 1" })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("list", { name: "Your files" })).toContainText("notes.txt");
});

test("the talk is renamed in place from the pencil on its title", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Tap and tell Ennam/ }).click();
  await page.locator(".hdr-crumb").hover();
  await page.getByRole("button", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Talk title" }).fill("Solar dryer seminar");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Solar dryer seminar" })).toBeVisible();
});
