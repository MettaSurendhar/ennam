import { describe, expect, it } from "vitest";
import { replayer, type DemoAnswers } from "./replay";

const step = (on: string, n: number) => ({ on, status: 201, reply: { n }, detail: { at: n }, versions: [n] });
const answers: DemoAnswers = { session: { id: "demo" }, detail: { at: 0 }, steps: [step("POST /messages", 1), step("PUT /segments/s5", 2)] };
const body = async (response: Promise<Response> | null): Promise<unknown> => (await response!).json();

describe("the demo's recorded answers", () => {
  it("move the talk on with each change, and start over with each play", async () => {
    const ask = replayer(answers);
    await ask("POST", "/api/demo/play");
    expect(await body(ask("GET", "/api/sessions/demo"))).toEqual({ at: 0 });
    expect(await body(ask("POST", "/api/sessions/demo/messages"))).toEqual({ n: 1 });
    expect(await body(ask("GET", "/api/sessions/demo"))).toEqual({ at: 1 });
    expect(await body(ask("PUT", "/api/sessions/demo/segments/s5"))).toEqual({ n: 2 });
    expect(await body(ask("GET", "/api/sessions/demo/versions"))).toEqual([2]);
    await ask("POST", "/api/demo/play");
    expect(await body(ask("GET", "/api/sessions/demo"))).toEqual({ at: 0 });
  });

  it("leave every other call to the server", () => {
    expect(replayer(answers)("GET", "/api/sessions")).toBeNull();
    expect(replayer(answers)("GET", "/api/sessions/demo-ennam-pitch")).toBeNull();
  });
});
