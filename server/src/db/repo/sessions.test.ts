import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, type EnnamDatabase } from "../index.js";
import { seedDemoSessions } from "../../seed/demoSessions.js";
import { addMessage, listMessages } from "./messages.js";
import { listAssets, listSegmentAssets } from "./assets.js";
import { getLatestFlow, listFlowVersions } from "./flows.js";
import { createSession, deleteSession, duplicateSession, getSession, listSessions } from "./sessions.js";

const directories: string[] = [];
const databases: EnnamDatabase[] = [];

function testDatabase(): { db: EnnamDatabase; dataDir: string } {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ennam-db-"));
  directories.push(dataDir);
  const db = openDatabase(dataDir);
  databases.push(db);
  seedDemoSessions(db, dataDir);
  return { db, dataDir };
}

afterEach(() => {
  for (const db of databases.splice(0)) {
    db.close();
  }
  for (const directory of directories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

describe("session repositories", () => {
  it("seeds the fixed Wispr demo with seven assigned assets", () => {
    const { db } = testDatabase();
    const demo = listSessions(db, "test-browser").find((session) => session.is_demo === 1);

    expect(demo?.title).toBe("Getting started with Wispr Flow");
    expect(demo?.target_seconds).toBe(120);
    expect(listFlowVersions(db, demo!.id)).toHaveLength(1);
    expect(getLatestFlow(db, demo!.id)?.flow_json).toContain("Getting started with Wispr Flow");
    expect(listAssets(db, demo!.id)).toHaveLength(7);
    expect(listSegmentAssets(db, demo!.id).map((row) => row.segment_id).sort()).toEqual(["s1", "s2", "s3", "s4", "s5", "s6", "s7"]);
  });

  it("creates and restores browser-owned sessions across database reopen", () => {
    const { db, dataDir } = testDatabase();
    db.close();

    const reopened = openDatabase(dataDir);
    const session = createSession(reopened, "browser-a", { title: "Placement talk", target_seconds: 120 });
    addMessage(reopened, session.id, {
      role: "user",
      kind: "transcript",
      content: "Naan en project pathi solren.",
    });

    const found = getSession(reopened, session.id, "browser-a");
    expect(found?.title).toBe("Placement talk");
    expect(listMessages(reopened, session.id)[0]?.content).toContain("project");

    reopened.close();
    const reopenedAgain = openDatabase(dataDir);
    expect(getSession(reopenedAgain, session.id, "browser-a")?.title).toBe("Placement talk");
    reopenedAgain.close();
  });

  it("duplicates demos and excludes demos from browser delete", () => {
    const { db, dataDir } = testDatabase();
    const demo = listSessions(db, "browser-b").find((session) => session.is_demo === 1)!;
    const copy = duplicateSession(db, demo.id, "browser-b", dataDir);

    expect(copy?.is_demo).toBe(0);
    expect(copy?.client_id).toBe("browser-b");
    expect(getLatestFlow(db, copy!.id)?.flow_json).toContain("Wispr Flow");
    expect(deleteSession(db, demo.id, "browser-b")).toBe(false);
  });

  it("replaces the current transcript instead of duplicating it", () => {
    const { db } = testDatabase();
    const session = createSession(db, "browser-c", { title: "Transcript talk" });
    addMessage(db, session.id, { role: "user", kind: "transcript", content: "First transcript" });
    addMessage(db, session.id, { role: "user", kind: "transcript", content: "Second transcript" });

    const transcripts = listMessages(db, session.id).filter((message) => message.kind === "transcript");
    expect(transcripts).toHaveLength(1);
    expect(transcripts[0]?.content).toBe("Second transcript");
  });
});
