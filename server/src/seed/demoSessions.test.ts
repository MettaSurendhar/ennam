import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type EnnamDatabase } from "../db/index.js";
import { addMessage, listMessages } from "../db/repo/messages.js";
import { getLatestFlow, listFlowVersions } from "../db/repo/flows.js";
import { createSession, listSessions } from "../db/repo/sessions.js";
import { understandingOut } from "../routes/understand.js";
import { DEMO_SESSIONS, seedDemoSessions } from "./demoSessions.js";

const directories: string[] = [];
const databases: EnnamDatabase[] = [];

function freshDatabase(): { db: EnnamDatabase; dataDir: string } {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-seed-"));
  directories.push(dataDir);
  const db = openDatabase(dataDir);
  databases.push(db);
  return { db, dataDir };
}

const demoIds = (db: EnnamDatabase): string[] =>
  (db.prepare("SELECT id FROM sessions WHERE is_demo = 1 ORDER BY id").all() as { id: string }[]).map((row) => row.id);

afterEach(() => {
  for (const db of databases.splice(0)) db.close();
  for (const directory of directories.splice(0)) fs.rmSync(directory, { recursive: true, force: true });
});

describe("demo seeding", () => {
  it("seeds the sample: the talk Watch the demo builds", () => {
    const { db, dataDir } = freshDatabase();
    seedDemoSessions(db, dataDir);

    expect(demoIds(db)).toEqual(["demo-ennam-pitch"]);
    const flow = JSON.parse(getLatestFlow(db, "demo-ennam-pitch")!.flow_json) as {
      key_terms: string[];
      segments: { role: string }[];
      flags: unknown[];
      questions: unknown[];
    };
    expect(flow.segments).toHaveLength(5);
    expect(flow.segments[0]?.role).toBe("hook");
    expect(flow.segments.at(-1)?.role).toBe("close");
    expect(flow.key_terms).toContain("speaking coach");
    // The talk after the demo's voice fix (part 1) and hand edit (part 5).
    expect(JSON.stringify(flow)).toContain("Vanakkam judges");
    expect(JSON.stringify(flow)).toContain("*Judges*, try the Ennam app for your own next talk");
  });

  it("stores the brief's language in the transcript message's meta", () => {
    const { db, dataDir } = freshDatabase();
    seedDemoSessions(db, dataDir);

    for (const { id } of DEMO_SESSIONS) {
      const transcript = listMessages(db, id).find((message) => message.kind === "transcript");
      expect(JSON.parse(transcript!.meta_json!)).toEqual({ language: "ta" });
    }
  });

  it("reseeds on every boot without duplicates", () => {
    const { db, dataDir } = freshDatabase();
    seedDemoSessions(db, dataDir);
    seedDemoSessions(db, dataDir);
    seedDemoSessions(db, dataDir);

    expect(demoIds(db)).toHaveLength(DEMO_SESSIONS.length);
    for (const { id } of DEMO_SESSIONS) {
      expect(listFlowVersions(db, id)).toHaveLength(1);
      expect(listMessages(db, id)).toHaveLength(2);
    }
  });

  it("deletes only demos that are not in the list, and never a browser's own talks", () => {
    const { db, dataDir } = freshDatabase();
    db.prepare("INSERT INTO sessions (id, client_id, title, is_demo) VALUES ('demo-retired', NULL, 'Old demo', 1)").run();
    const owned = createSession(db, "browser-k9", { title: "My review", target_seconds: 90 });
    addMessage(db, owned.id, { role: "user", kind: "transcript", content: "En project pathi" });

    seedDemoSessions(db, dataDir);

    expect(demoIds(db)).toEqual(["demo-ennam-pitch"]);
    const mine = listSessions(db, "browser-k9").filter((session) => session.is_demo === 0);
    expect(mine.map((session) => session.id)).toEqual([owned.id]);
    expect(listMessages(db, owned.id)).toHaveLength(1);
  });

  it("removes a retired demo's slide files, and only those", () => {
    const { db, dataDir } = freshDatabase();
    const uploads = path.join(dataDir, "uploads");
    fs.mkdirSync(uploads, { recursive: true });
    db.prepare("INSERT INTO sessions (id, client_id, title, is_demo) VALUES ('demo-wispr-flow', NULL, 'Old demo', 1)").run();
    for (const name of ["demo-wispr-flow-1-slide-1.png", "a1b2c3-my-slide.png"]) fs.writeFileSync(path.join(uploads, name), "png");

    seedDemoSessions(db, dataDir);

    expect(fs.readdirSync(uploads)).toEqual(["a1b2c3-my-slide.png"]);
  });

  it("lists demos in the seed list's order", () => {
    const { db, dataDir } = freshDatabase();
    seedDemoSessions(db, dataDir);

    const listed = listSessions(db, "any-browser").filter((session) => session.is_demo === 1).map((session) => session.id);
    expect(listed).toEqual(DEMO_SESSIONS.map((demo) => demo.id));
  });
  it("gives the sample a reading of its own brief (K2), current, with one open question", () => {
    const { db, dataDir } = freshDatabase();
    seedDemoSessions(db, dataDir);
    seedDemoSessions(db, dataDir);
    const reading = understandingOut(db, "demo-ennam-pitch");
    expect(reading).toMatchObject({ current: true, changed: null, title: "Ennam speaking coach app overview", answers: {}, skipped: [] });
    expect(reading?.questions.map((q) => q.id)).toEqual(["q1"]);
    expect(reading?.key_terms).toContain("Ennam app");
  });
});
