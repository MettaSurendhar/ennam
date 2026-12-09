import { describe, expect, it } from "vitest";
import { lengthFit } from "./TalkCheck";

describe("lengthFit", () => {
  it("fits within 15% of the target, and says long or short outside it", () => {
    expect(lengthFit(90, 90)).toBe("Fits");
    expect(lengthFit(103, 90)).toBe("Fits");
    expect(lengthFit(104, 90)).toBe("Long");
    expect(lengthFit(77, 90)).toBe("Fits");
    expect(lengthFit(70, 90)).toBe("Short");
    expect(lengthFit(70, null)).toBeNull();
  });
});
