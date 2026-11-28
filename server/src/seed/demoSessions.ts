import fs from "node:fs";
import path from "node:path";
import type { EnnamDatabase } from "../db/index.js";
import { createId } from "../lib/ids.js";

const demoTranscript = `Hi, naan en project pathi solren. Idhu oru attendance app. Namma college la ippo register la kaiyala ezhudhi attendance edukkuranga, adhunala every class la neraya time waste aagudhu. So naanga oru app panninom. Teacher phone la oru QR code kaatuvanga, students scan pannina attendance automatic ah mark aagidum. Backend ku Node use pannirukom, database ku MongoDB. Test panna pothu, 60 students ku attendance edukka 5 minutes aachu, ippo oru minute kulla mudinjidudhu. Next step, student absent na parents ku SMS anuppura feature add pannalam nu plan.`;

const demoFlow = {
  title: "Taking attendance in one minute",
  language: "en",
  target_seconds: 90,
  segments: [
    { id: "s1", kind: "opening", title: "Hook", text: "Taking attendance by hand wastes a *lot* of class time. // We built a simple app to fix *that*.", slide_hint: null, delivery: { pace: "normal", cue: "Pause after the first sentence. Look up." } },
    { id: "s2", kind: "point", title: "The problem", text: "In our college, teachers still write attendance in a register. / It takes *minutes* from every single class.", slide_hint: null, delivery: { pace: "normal", cue: "Say 'minutes' slowly." } },
    { id: "s3", kind: "point", title: "How it works", text: "The teacher shows a QR code on their phone. / Students *scan* it, // and attendance is marked *automatically*.", slide_hint: null, delivery: { pace: "normal", cue: "Keep it simple. One idea per sentence." } },
    { id: "s4", kind: "point", title: "Tech used", text: "We built it with a *Node.js* backend and a *MongoDB* database.", slide_hint: null, delivery: { pace: "fast", cue: "Quick and confident." } },
    { id: "s5", kind: "point", title: "Results", text: "In testing, attendance for 60 students dropped from about *five minutes* to under *one minute*.", slide_hint: null, delivery: { pace: "slow", cue: "Slow down on the numbers." } },
    { id: "s6", kind: "point", title: "Next step", text: "Next, we plan to send an *SMS to parents* when a student is absent.", slide_hint: null, delivery: { pace: "normal", cue: "Sound forward-looking." } },
    { id: "s7", kind: "closing", title: "Close", text: "In short, // ~we gave a few minutes of every class back~ to *teaching*. Thank you.", slide_hint: null, delivery: { pace: "slow", cue: "Smile. End on 'Thank you'." } },
  ],
  questions: [
    "Did you test this in a real classroom, or in a demo?",
    "Do you want to say who built which part?",
  ],
  flags: [
    { segment_id: "s5", note: "Test results come from your recording. Confirm the numbers." },
  ],
};

function slideSvg(title: string, subtitle: string, accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
  <rect width="960" height="540" fill="#F6F6F4"/>
  <rect x="48" y="48" width="864" height="444" rx="16" fill="#FFFFFF" stroke="#DDDBD6"/>
  <circle cx="96" cy="96" r="16" fill="${accent}"/>
  <text x="132" y="112" fill="#1B1A19" font-family="sans-serif" font-size="44" font-weight="600">${title}</text>
  <text x="132" y="196" fill="#55524E" font-family="sans-serif" font-size="30">${subtitle}</text>
</svg>`;
}

export function seedDemoSessions(db: EnnamDatabase, dataDir: string): void {
  const count = db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE is_demo = 1").get() as { count: number };
  if (count.count > 0) {
    const existing = db.prepare("SELECT id FROM sessions WHERE is_demo = 1 AND title = 'College attendance app talk'").get() as { id: string } | undefined;
    if (existing) {
      db.prepare("UPDATE sessions SET target_seconds = 90, updated_at = datetime('now') WHERE id = ?").run(existing.id);
      const flow = db.prepare("SELECT id, flow_json FROM flow_versions WHERE session_id = ? ORDER BY version DESC LIMIT 1").get(existing.id) as { id: string; flow_json: string } | undefined;
      if (flow) {
        const parsed = JSON.parse(flow.flow_json) as { target_seconds: number | null };
        parsed.target_seconds = 90;
        db.prepare("UPDATE flow_versions SET flow_json = ? WHERE id = ?").run(JSON.stringify(parsed), flow.id);
      }
    }
    return;
  }

  const uploadsDir = path.join(dataDir, "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });

  const seed = db.transaction(() => {
    const sessionId = createId();
    db.prepare(`
      INSERT INTO sessions (id, client_id, title, mode, target_seconds, is_demo)
      VALUES (?, NULL, 'College attendance app talk', 'presentation', 90, 1)
    `).run(sessionId);

    const transcriptId = createId();
    db.prepare(`
      INSERT INTO messages (id, session_id, role, kind, content)
      VALUES (?, ?, 'user', 'transcript', ?)
    `).run(transcriptId, sessionId, demoTranscript);

    const flowMessageId = createId();
    db.prepare(`
      INSERT INTO messages (id, session_id, role, kind, content)
      VALUES (?, ?, 'assistant', 'flow', 'Talk created')
    `).run(flowMessageId, sessionId);

    db.prepare(`
      INSERT INTO flow_versions (id, session_id, version, flow_json, created_by, message_id)
      VALUES (?, ?, 1, ?, 'demo', ?)
    `).run(createId(), sessionId, JSON.stringify(demoFlow), flowMessageId);

    const slides = [
      { title: "The problem", subtitle: "Attendance takes time from every class", accent: "#C81E57", filename: "problem.svg" },
      { title: "How it works", subtitle: "Show a QR code. Students scan.", accent: "#C81E57", filename: "how-it-works.svg" },
      { title: "Results", subtitle: "Five minutes became under one minute", accent: "#C81E57", filename: "results.svg" },
    ];

    const assetIds: string[] = [];
    slides.forEach((slide, index) => {
      const assetId = createId();
      const storedName = `demo-${slide.filename}`;
      fs.writeFileSync(path.join(uploadsDir, storedName), slideSvg(slide.title, slide.subtitle, slide.accent), "utf8");
      db.prepare(`
        INSERT INTO assets (id, session_id, kind, filename, stored_name, mime, width, height, position, label)
        VALUES (?, ?, 'image', ?, ?, 'image/svg+xml', 960, 540, ?, ?)
      `).run(assetId, sessionId, slide.filename, storedName, index, slide.title);
      assetIds.push(assetId);
    });

    db.prepare("INSERT INTO segment_assets (session_id, segment_id, asset_id) VALUES (?, 's2', ?)").run(sessionId, assetIds[0]);
    db.prepare("INSERT INTO segment_assets (session_id, segment_id, asset_id) VALUES (?, 's3', ?)").run(sessionId, assetIds[1]);
    db.prepare("INSERT INTO segment_assets (session_id, segment_id, asset_id) VALUES (?, 's5', ?)").run(sessionId, assetIds[2]);
  });

  seed();
}
