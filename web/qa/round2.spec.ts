import { test, expect } from "@playwright/test";

// Round 2 on the pages (12 Dec): Draft's dock and versions, Flow's delivery notes, and runs timed against the talk.

test("Draft: the dock is Type · mic · Practise the flow; an earlier version opens and can become the talk", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/draft");
  await page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Duplicate to edit" }).click();
  const dock = page.getByRole("region", { name: "Change the talk" });
  await expect(dock.getByRole("button", { name: "Type", exact: true })).toBeVisible();
  await expect(dock.getByRole("button", { name: "Say the change" })).toBeVisible();
  await expect(dock.getByRole("button", { name: "Practise the flow" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hear the whole talk" })).toBeVisible();

  const id = page.url().match(/talk\/([^/]+)\/draft/)![1]!;
  const client = await page.evaluate(() => localStorage.getItem("ennam-client-id"));
  const put = (text: string) => page.request.put(`/api/sessions/${id}/segments/s2`, { headers: { "X-Client-Id": client!, "Content-Type": "application/json" }, data: { text } });
  await put("First change.");
  await put("Second change.");
  await page.reload();
  const prose = page.locator("#part-1 .prose");
  await expect(prose).toHaveText("Second change.");

  const changes = page.getByRole("list", { name: "Versions, newest first" });
  await changes.getByRole("button", { name: /^Version 2/ }).click();
  await expect(page.getByText("You're looking at an earlier version.")).toBeVisible();
  await expect(prose).toHaveText("First change.");
  await page.getByRole("button", { name: "Back to the latest" }).click();
  await expect(prose).toHaveText("Second change.");

  await changes.getByRole("button", { name: /^Version 2/ }).click();
  await page.getByRole("button", { name: "Use this version" }).click();
  await expect(page.getByText("You're looking at an earlier version.")).toHaveCount(0);
  await expect(prose).toHaveText("First change.");
  await dock.getByRole("button", { name: "Practise the flow" }).click();
  await expect(page).toHaveURL(/\/flow$/);
  await expect(page.locator("main")).toContainText("First change.");
});

test("Flow marks each part's delivery note; the stage times a run against the talk itself", async ({ page }) => {
  await page.goto("/#/talk/demo-student-review/flow");
  await expect(page.locator(".cue-note").first()).toContainText("Delivery");
  await page.goto("/#/talk/demo-student-review/rehearse");
  const stage = page.getByRole("region", { name: "Rehearsal stage" });
  await expect(stage).toContainText("of 1:20");
  await expect(stage.getByRole("button", { name: /Auto-scroll/ })).toBeVisible();
  await expect(stage).not.toContainText("Timer run");
});
