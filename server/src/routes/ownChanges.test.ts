import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { seedDemoSessions } from "../seed/demoSessions.js";
import { createApp } from "../app.js";

// K6: the speaker's own changes, a hand edit and "Looks good", each saved as a version made by the user.

let db: EnnamDatabase | undefined;
let dataDir: string | undefined;
let server: Server | undefined;

afterEach(() => {
  server?.close();
  db?.close();
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
  server = undefined;
  db = undefined;
  dataDir = undefined;
});

type FlowBody = { version: { version: number; created_by: string }; flow: { segments: { id: string; text: string; edited_by_user?: boolean }[]; flags: { segment_id: string; note: string }[] } };

async function start(): Promise<{ url: string; headers: Record<string, string>; demoId: string; copyId: string }> {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-own-"));
  db = openDatabase(dataDir);
  seedDemoSessions(db, dataDir);
  server = createApp(db, dataDir).listen(0);
  await new Promise<void>((resolve) => server!.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/sessions`;
  const headers = { "X-Client-Id": "own-changes", "Content-Type": "application/json" };
  const demoId = "demo-ennam-pitch";
  const copy = await (await fetch(`${url}/${demoId}/duplicate`, { method: "POST", headers })).json() as { id: string };
  return { url, headers, demoId, copyId: copy.id };
}

describe("the speaker's own changes (K6)", () => {
  it("saves a hand edit as a new version, tagged as the speaker's, and it survives a reload", async () => {
    const { url, headers, copyId } = await start();
    const response = await fetch(`${url}/${copyId}/segments/s2`, { method: "PUT", headers, body: JSON.stringify({ text: "In my own words, *this part* is shorter." }) });
    expect(response.status).toBe(201);
    const body = await response.json() as FlowBody;
    expect(body.version.created_by).toBe("user");
    const detail = await (await fetch(`${url}/${copyId}`, { headers })).json() as { latest_flow: { flow: FlowBody["flow"] } };
    expect(detail.latest_flow.flow.segments[1]).toMatchObject({ text: "In my own words, *this part* is shorter.", edited_by_user: true });
  });

  it("refuses broken marks, and any change to a sample", async () => {
    const { url, headers, demoId, copyId } = await start();
    const broken = await fetch(`${url}/${copyId}/segments/s2`, { method: "PUT", headers, body: JSON.stringify({ text: "Half *marked" }) });
    expect(broken.status).toBe(400);
    expect((await broken.json() as { error: { code: string } }).error.code).toBe("VALIDATION_ERROR");
    const sample = await fetch(`${url}/${demoId}/segments/s2`, { method: "PUT", headers, body: JSON.stringify({ text: "Hello there." }) });
    expect(sample.status).toBe(403);
  });

  it("Practise the flow marks the parts that have none, as one version, and leaves marked parts alone", async () => {
    const { url, headers, demoId, copyId } = await start();
    await fetch(`${url}/${copyId}/segments/s2`, { method: "PUT", headers, body: JSON.stringify({ text: "I built the Ennam app for people like us. Is it a speaking coach? It listens to every rehearsal." }) });
    const before = await (await fetch(`${url}/${copyId}`, { headers })).json() as { latest_flow: { flow: FlowBody["flow"] } };
    const marked3 = before.latest_flow.flow.segments[2]!.text;

    const response = await fetch(`${url}/${copyId}/marks`, { method: "POST", headers });
    expect(response.status).toBe(201);
    const body = await response.json() as FlowBody & { marked: number[]; version: { label: string; created_by: string } };
    expect(body.marked).toContain(2);
    expect(body.version).toMatchObject({ created_by: "user" });
    expect(body.version.label).toMatch(/^Ennam marked part/);
    expect(body.flow.segments[1]!.text).toBe("I built the *Ennam app* for people like us. / Is it a *speaking coach*? // It listens to ~every rehearsal~.");
    expect(body.flow.segments[2]!.text).toBe(marked3);

    const again = await fetch(`${url}/${copyId}/marks`, { method: "POST", headers });
    expect(again.status).toBe(200);
    expect((await again.json() as { marked: number[] }).marked).toEqual([]);
    expect((await fetch(`${url}/${demoId}/marks`, { method: "POST", headers })).status).toBe(403);
  });

  it("removes a flag on Looks good", async () => {
    const { url, headers, copyId } = await start();
    // The sample has no flags, so this copy gets one, as the code checks would add it.
    const added = { segment_id: "s2", note: "Check this.", quote: "speaking coach" };
    db!.prepare("UPDATE flow_versions SET flow_json = json_set(flow_json, '$.flags', json(?)) WHERE session_id = ?").run(JSON.stringify([added]), copyId);
    const detail = await (await fetch(`${url}/${copyId}`, { headers })).json() as { latest_flow: { flow: FlowBody["flow"] } };
    const flag = detail.latest_flow.flow.flags[0];
    expect(flag).toBeDefined();
    const response = await fetch(`${url}/${copyId}/flags/dismiss`, { method: "POST", headers, body: JSON.stringify({ segment_id: flag!.segment_id, note: flag!.note }) });
    expect(response.status).toBe(201);
    const body = await response.json() as FlowBody;
    expect(body.flow.flags).toHaveLength(detail.latest_flow.flow.flags.length - 1);
  });
});

describe("Undo and the Changes list (K6)", () => {
  type Version = { version: number; created_by: string; label: string | null; restored_from: number | null };
  const textOf = async (url: string, id: string, headers: Record<string, string>) =>
    ((await (await fetch(`${url}/${id}`, { headers })).json()) as { latest_flow: { flow: FlowBody["flow"] } }).latest_flow.flow.segments[1]!.text;

  it("steps back one change at a time, and every version says what it was", async () => {
    const { url, headers, copyId } = await start();
    const original = await textOf(url, copyId, headers);
    await fetch(`${url}/${copyId}/segments/s2`, { method: "PUT", headers, body: JSON.stringify({ text: "First change." }) });
    await fetch(`${url}/${copyId}/segments/s2`, { method: "PUT", headers, body: JSON.stringify({ text: "Second change." }) });

    expect((await fetch(`${url}/${copyId}/undo`, { method: "POST", headers })).status).toBe(201);
    expect(await textOf(url, copyId, headers)).toBe("First change.");
    await fetch(`${url}/${copyId}/undo`, { method: "POST", headers });
    expect(await textOf(url, copyId, headers)).toBe(original);
    const nothing = await fetch(`${url}/${copyId}/undo`, { method: "POST", headers });
    expect(nothing.status).toBe(409);

    const versions = await (await fetch(`${url}/${copyId}/versions`, { headers })).json() as Version[];
    expect(versions.map((v) => v.label)).toEqual([null, "You edited part 2", "You edited part 2", "Back to version 2", "Back to version 1"]);
    expect(versions.at(-1)!.restored_from).toBe(1);
  });

  it("shows any version's talk, and choosing an older one makes it the talk the next steps use", async () => {
    const { url, headers, copyId } = await start();
    await fetch(`${url}/${copyId}/segments/s2`, { method: "PUT", headers, body: JSON.stringify({ text: "First change." }) });
    await fetch(`${url}/${copyId}/segments/s2`, { method: "PUT", headers, body: JSON.stringify({ text: "Second change." }) });

    const v2 = await (await fetch(`${url}/${copyId}/versions/2`, { headers })).json() as { version: number; flow: FlowBody["flow"] };
    expect(v2.version).toBe(2);
    expect(v2.flow.segments[1]!.text).toBe("First change.");
    expect((await fetch(`${url}/${copyId}/versions/99`, { headers })).status).toBe(404);

    expect((await fetch(`${url}/${copyId}/versions/2/restore`, { method: "POST", headers })).status).toBe(201);
    expect(await textOf(url, copyId, headers)).toBe("First change.");
  });
});
