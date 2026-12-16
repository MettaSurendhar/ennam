// "Watch the demo" on the always-on front page: the server may be asleep, so its answers to the demo are played
// back from one recording (public/demo/api.json, made from a real play by `npm run demo:answers`). The screens,
// the clips and the matching are the real ones. Beside its server, the app asks the server as always.

type Step = { on: string; status: number; reply: unknown; detail: unknown; versions: unknown };
export type DemoAnswers = { session: { id: string }; detail: unknown; steps: Step[] };

/** Long enough to see Ennam thinking, as the server's own replay does. */
const THINK_MS = 900;
const THINKS = /\/(understand|generate|revise)$/;

const answer = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Answers the demo talk's calls in order; null for any other call. */
export function replayer(answers: DemoAnswers): (method: string, path: string) => Promise<Response> | null {
  const talk = `/api/sessions/${answers.session.id}`;
  let at = -1;
  return (method, path) => {
    if (method === "POST" && path === "/api/demo/play") { at = -1; return Promise.resolve(answer({ session: answers.session }, 201)); }
    if (path !== talk && !path.startsWith(`${talk}/`)) return null;
    const now = at < 0 ? null : answers.steps[at]!;
    if (method === "GET") return Promise.resolve(answer(path === talk ? now?.detail ?? answers.detail : now?.versions ?? []));
    const next = answers.steps.findIndex((s, i) => i > at && s.on === `${method} ${path.slice(talk.length)}`);
    if (next < 0) return Promise.resolve(answer({ error: { code: "NOT_FOUND", message: "The demo has no answer for this step." } }, 404));
    at = next;
    const step = answers.steps[next]!;
    return new Promise((resolve) => setTimeout(() => resolve(answer(step.reply, step.status)), THINKS.test(path) ? THINK_MS : 0));
  };
}

export const loadAnswers = async (): Promise<DemoAnswers> => (await fetch("/demo/api.json")).json() as Promise<DemoAnswers>;
