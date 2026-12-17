import type { RequestHandler } from "express";

/** WEB_ORIGINS: the sites allowed to call this API from a browser, comma-separated (the always-on front page). */
const allowed = (): string[] => (process.env.WEB_ORIGINS ?? "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean);

/** FRONT_PAGE: the address people should use instead of the server's own. Only if it may call the API, or it wouldn't work. */
export function frontPage(): string | null {
  const address = (process.env.FRONT_PAGE ?? "").trim().replace(/\/$/, "");
  return allowed().includes(address) ? address : null;
}

/** Lets only the listed sites read the API's answers. Empty: same site only, as with `docker compose up`. */
export const crossOrigin: RequestHandler = (request, response, next) => {
  const origin = request.header("Origin");
  if (origin && allowed().includes(origin)) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Access-Control-Expose-Headers", "X-Voice-Key");
    response.vary("Origin");
    if (request.method === "OPTIONS") {
      response.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE");
      response.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Client-Id, X-Usage-Key");
      response.setHeader("Access-Control-Max-Age", "86400");
      response.status(204).end();
      return;
    }
  }
  next();
};
