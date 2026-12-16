import { z } from "zod";
import type { EnnamDatabase } from "../index.js";
import { metricsSchema, savedReportSchema } from "../../lib/runSchemas.js";
import { talkProfileSchema } from "../../llm/profile.js";
import { flowSchema } from "../../llm/schema.js";
import { storedUnderstandingSchema } from "./understanding.js";

// A talk's copy for the speaker's own browser (web/src/keep/): on a free host the server can lose its disk, and
// the browser then gives the talk back. Everything but slide pictures, which would be too big. A copy comes from
// a browser, so it's checked like any other input, and a talk is only ever added, never overwritten.

/** This database's own id: a new one means the old data is gone, so missing talks were lost, not deleted. */
export const databaseId = (db: EnnamDatabase): string =>
  (db.prepare("SELECT value FROM meta WHERE key = 'db_id'").get() as { value: string }).value;

const MAX_VERSIONS = 60;
const MAX_RUNS = 100;
const MAX_MESSAGES = 300;
/** Reports are the big part of a copy: only the newest few are kept. */
const MAX_REPORTS = 6;

const id = z.string().uuid();
const at = z.string().regex(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
const json = z.string().max(400_000).refine((s) => { try { JSON.parse(s); return true; } catch { return false; } });
const jsonOf = (schema: z.ZodType) => json.refine((s) => schema.safeParse(JSON.parse(s)).success);

export const backupSchema = z.object({
  v: z.literal(1),
  session: z.object({
    id, title: z.string().min(1).max(120), mode: z.enum(["presentation", "post"]), target_seconds: z.number().int().positive().max(3600).nullable(),
    profile_json: jsonOf(talkProfileSchema).nullable(), understanding_json: jsonOf(storedUnderstandingSchema).nullable(),
    title_by_user: z.number().int().min(0).max(1), created_at: at, updated_at: at,
  }).strict(),
  messages: z.array(z.object({
    id, role: z.enum(["user", "assistant", "system"]), kind: z.enum(["transcript", "instruction", "flow", "rehearsal", "error", "note"]),
    content: z.string().min(1).max(60_000), meta_json: json.nullable(), created_at: at,
  }).strict()).max(MAX_MESSAGES),
  versions: z.array(z.object({
    id, version: z.number().int().positive(), flow_json: jsonOf(flowSchema), created_by: z.enum(["llm", "user", "demo", "restore"]),
    message_id: id.nullable(), label: z.string().max(500).nullable(), restored_from: z.number().int().positive().nullable(), created_at: at,
  }).strict()).max(MAX_VERSIONS),
  materials: z.array(z.object({
    id, name: z.string().min(1).max(300), kind: z.enum(["pdf", "pptx", "docx", "md", "txt", "image"]),
    text: z.string().max(600_000), words: z.number().int().min(0), created_at: at,
  }).strict()).max(3),
  runs: z.array(z.object({
    id, version_id: id.nullable(), wpm: z.number().int().min(0).max(400), duration_ms: z.number().int().min(0), target_ms: z.number().int().min(0).nullable(),
    per_segment_json: json, metrics_json: jsonOf(metricsSchema).nullable(), report_json: jsonOf(savedReportSchema).nullable(), created_at: at,
  }).strict()).max(MAX_RUNS),
}).strict();
export type TalkBackup = z.infer<typeof backupSchema>;

const newest = (table: string, order: string, limit: number, columns: string): string =>
  `SELECT ${columns} FROM (SELECT *, rowid AS r FROM ${table} WHERE session_id = ? ORDER BY ${order} DESC, rowid DESC LIMIT ${limit}) ORDER BY ${order}, r`;

/** The caller has checked the talk is this browser's. */
export function backupTalk(db: EnnamDatabase, sessionId: string): TalkBackup {
  const runs = db.prepare(newest("rehearsals", "created_at", MAX_RUNS, "id, version_id, wpm, duration_ms, target_ms, per_segment_json, metrics_json, report_json, created_at")).all(sessionId) as TalkBackup["runs"];
  const withReport = runs.filter((r) => r.report_json !== null).slice(-MAX_REPORTS);
  return {
    v: 1,
    session: db.prepare("SELECT id, title, mode, target_seconds, profile_json, understanding_json, title_by_user, created_at, updated_at FROM sessions WHERE id = ?").get(sessionId) as TalkBackup["session"],
    messages: db.prepare(newest("messages", "created_at", MAX_MESSAGES, "id, role, kind, content, meta_json, created_at")).all(sessionId) as TalkBackup["messages"],
    versions: db.prepare(newest("flow_versions", "version", MAX_VERSIONS, "id, version, flow_json, created_by, message_id, label, restored_from, created_at")).all(sessionId) as TalkBackup["versions"],
    materials: db.prepare("SELECT id, name, kind, text, words, created_at FROM materials WHERE session_id = ? ORDER BY created_at, rowid").all(sessionId) as TalkBackup["materials"],
    runs: runs.map((r) => (withReport.includes(r) ? r : { ...r, report_json: null })),
  };
}

/** Adds the talk back for this browser, with the ids it had, so open pages keep working. False: it's already here. */
export function restoreTalk(db: EnnamDatabase, clientId: string, talk: TalkBackup): boolean {
  const s = talk.session;
  if (db.prepare("SELECT 1 FROM sessions WHERE id = ?").get(s.id)) return false;
  db.transaction(() => {
    db.prepare(`
      INSERT INTO sessions (id, client_id, title, mode, target_seconds, profile_json, understanding_json, title_by_user, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(s.id, clientId, s.title, s.mode, s.target_seconds, s.profile_json, s.understanding_json, s.title_by_user, s.created_at, s.updated_at);
    const message = db.prepare("INSERT INTO messages (id, session_id, role, kind, content, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
    for (const m of talk.messages) message.run(m.id, s.id, m.role, m.kind, m.content, m.meta_json, m.created_at);
    const messages = new Set(talk.messages.map((m) => m.id));
    const version = db.prepare("INSERT INTO flow_versions (id, session_id, version, flow_json, created_by, message_id, label, restored_from, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    for (const v of talk.versions) version.run(v.id, s.id, v.version, v.flow_json, v.created_by, v.message_id && messages.has(v.message_id) ? v.message_id : null, v.label, v.restored_from, v.created_at);
    const versions = new Set(talk.versions.map((v) => v.id));
    const material = db.prepare("INSERT INTO materials (id, session_id, name, kind, text, words, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
    for (const m of talk.materials) material.run(m.id, s.id, m.name, m.kind, m.text, m.words, m.created_at);
    const run = db.prepare("INSERT INTO rehearsals (id, session_id, version_id, wpm, duration_ms, target_ms, per_segment_json, metrics_json, report_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    for (const r of talk.runs) run.run(r.id, s.id, r.version_id && versions.has(r.version_id) ? r.version_id : null, r.wpm, r.duration_ms, r.target_ms, r.per_segment_json, r.metrics_json, r.report_json, r.created_at);
  })();
  return true;
}
