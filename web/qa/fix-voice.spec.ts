import { expect, test, type Page } from "@playwright/test";

// A part's Fix listens first (the developer's request, 13 Dec): Ennam is voice first, so Fix starts the mic
// instead of opening a text box. Where the mic can't start, the bar is ready to type.

async function ownTalk(page: Page): Promise<void> {
  await page.goto("/#/talk/demo-student-review/draft");
  await page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Duplicate to edit" }).click();
  await expect(page.getByRole("region", { name: "Change the talk" }).getByRole("button", { name: "Type", exact: true })).toBeVisible();
}

test("a part's Fix starts listening, and what was said becomes that part's change", async ({ page }) => {
  // A silent microphone, and speech recognition that hears one line.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
    class Heard {
      continuous = false; interimResults = false; lang = "";
      onresult: ((e: unknown) => void) | null = null; onerror: (() => void) | null = null; onend: (() => void) | null = null;
      start() {
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: "say React not React Native", confidence: 0.9 }], { isFinal: true })] }), 100);
      }
      stop() { setTimeout(() => this.onend?.(), 50); }
      abort() { this.stop(); }
    }
    Object.assign(window, { SpeechRecognition: Heard, webkitSpeechRecognition: Heard });
  });
  await ownTalk(page);
  const dock = page.getByRole("region", { name: "Change the talk" });

  await page.locator("#part-2").getByRole("button", { name: /Fix/ }).click();
  const stop = dock.getByRole("button", { name: /^Stop, / });
  await expect(stop).toBeVisible();
  await expect(stop).toBeFocused();
  await stop.click();

  await expect(dock.getByRole("textbox", { name: "Change the talk" })).toHaveValue("say React not React Native");
  await expect(dock.getByRole("group", { name: "Parts to change" }).getByRole("button", { name: /^Part 3/ })).toBeVisible();
  await expect(dock.getByRole("button", { name: "Apply" })).toBeEnabled();
});

test("with the microphone blocked, Fix says so and is ready to type", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("Permission denied", "NotAllowedError"); };
  });
  await ownTalk(page);
  const dock = page.getByRole("region", { name: "Change the talk" });

  await page.locator("#part-2").getByRole("button", { name: /Fix/ }).click();
  await expect(dock.getByText("The microphone isn't available, so type the change.")).toBeVisible();
  await expect(dock.getByRole("textbox", { name: "Change the talk" })).toBeFocused();
});
