import { z } from "zod";

// Turso's SQL over HTTP (docs.turso.tech/sdk/http/reference, read 16 Dec 2026): POST <database>/v2/pipeline.

export type Value = string | number | null;
export type Statement = { sql: string; args?: readonly Value[] };
export type Row = Record<string, Value>;
export type HostedDatabase = { run: (statements: readonly Statement[]) => Promise<Row[][]> };

const TIMEOUT_MS = 20_000;

/** TURSO_DATABASE_URL and TURSO_AUTH_TOKEN. Null when they're not set: the data stays in the local file only. */
export function hostedConfig(): { url: string; token: string } | null {
  const given = process.env.TURSO_DATABASE_URL?.trim();
  const token = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!given || !token) return null;
  const url = given.replace(/^(libsql|turso):\/\//, "https://").replace(/\/+$/, "");
  if (!/^https:\/\/[^\s/]+$/.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)) return null;
  return { url, token };
}

const cell = z.object({ type: z.string(), value: z.union([z.string(), z.number()]).optional() }).passthrough();
const answerSchema = z.object({
  results: z.array(z.object({
    type: z.string(),
    response: z.object({
      type: z.string(),
      result: z.object({ cols: z.array(z.object({ name: z.string().nullable() }).passthrough()), rows: z.array(z.array(cell)) }).passthrough().optional(),
    }).passthrough().optional(),
  }).passthrough()),
}).passthrough();

const encode = (value: Value): Record<string, string> =>
  value === null ? { type: "null" } : typeof value === "number" ? { type: "integer", value: String(Math.round(value)) } : { type: "text", value };
const decode = ({ type, value }: z.infer<typeof cell>): Value =>
  type === "null" || value === undefined ? null : type === "integer" || type === "float" ? Number(value) : String(value);

/** Its errors carry a status only: never a statement, whose values are people's talks. */
export function turso({ url, token }: { url: string; token: string }): HostedDatabase {
  return {
    run: async (statements) => {
      if (!statements.length) return [];
      const response = await fetch(`${url}/v2/pipeline`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ requests: [
          ...statements.map(({ sql, args = [] }) => ({ type: "execute", stmt: { sql, args: args.map(encode) } })),
          { type: "close" },
        ] }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`The hosted database answered HTTP ${response.status}.`);
      const { results } = answerSchema.parse(await response.json());
      return statements.map((_, i) => {
        const result = results[i]?.type === "ok" ? results[i].response?.result : undefined;
        if (!result) throw new Error(`The hosted database refused statement ${i + 1} of ${statements.length}.`);
        return result.rows.map((row) => Object.fromEntries(row.map((c, k) => [result.cols[k]?.name ?? `c${k}`, decode(c)])));
      });
    },
  };
}
