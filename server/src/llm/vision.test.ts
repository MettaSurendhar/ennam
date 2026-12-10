import { describe, expect, it } from "vitest";
import { cleanImageText, readImage } from "./vision.js";

describe("reading images", () => {
  it("cleans the model's text: control characters, spaces and blank lines", () => {
    expect(cleanImageText("  Priya S.\u0007\n\n\n\nFlutter   developer \t ")).toBe("Priya S. \n\nFlutter developer");
  });

  it("caps very long replies at 3,000 words", () => {
    expect(cleanImageText(Array.from({ length: 3100 }, () => "w").join(" ")).split(" ")).toHaveLength(3000);
  });

  it("refuses types other than PNG, JPG and WebP before calling anything", async () => {
    await expect(readImage(Buffer.from("<svg/>"), "image/svg+xml")).rejects.toMatchObject({ code: "UNSUPPORTED_FILE" });
  });
});
