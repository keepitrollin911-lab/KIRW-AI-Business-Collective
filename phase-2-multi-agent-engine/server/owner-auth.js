import crypto from "node:crypto";
import express from "express";

const COOKIE = "__Host-kirw_owner";
const COOKIE_OPTIONS = { path: "/", secure: true, httpOnly: true, sameSite: "strict" };
const SESSION_MS = 8 * 60 * 60 * 1000;
const sha = (value) => crypto.createHash("sha256").update(value).digest();
const privateResponse = (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};
const browserWriteAllowed = (req) => req.is("application/json") &&
  (!req.get("Sec-Fetch-Site") || req.get("Sec-Fetch-Site") === "same-origin");

export function createOwnerAuth(secret = "") {
  const configured = /^[!-~]{32,512}$/.test(secret);
  const expected = configured ? sha(secret) : null;
  const sessions = new Map();

  function matches(value) {
    return configured && typeof value === "string" && value.length <= 512 &&
      crypto.timingSafeEqual(sha(value), expected);
  }
  function sessionId(req) {
    const cookie = (req.get("Cookie") || "").split(/;\s*/).find(part => part.startsWith(COOKIE + "="));
    return cookie?.slice(COOKIE.length + 1);
  }
  function validSession(req) {
    const id = sessionId(req);
    const expiry = sessions.get(id);
    if (expiry > Date.now()) return true;
    sessions.delete(id);
    return false;
  }

  const router = express.Router();
  router.use(privateResponse);
  router.get("/status", (req, res) => res.json({ configured, signedIn: validSession(req) }));
  router.post("/login", (req, res, next) => {
    if (!configured) return res.status(503).json({ error: "Owner sign-in is not configured on the server." });
    if (!browserWriteAllowed(req)) return res.status(403).json({ error: "Use the sign-in form from this dashboard." });
    next();
  }, express.json({ limit: "2kb" }), (req, res) => {
    const now = Date.now();
    if (!matches(req.body?.token)) {
      return res.status(401).json({ error: "Owner sign-in key not recognized." });
    }
    for (const [id, expiry] of sessions) if (expiry <= now) sessions.delete(id);
    sessions.delete(sessionId(req));
    if (sessions.size >= 20) sessions.delete(sessions.keys().next().value);
    const id = crypto.randomBytes(32).toString("base64url");
    sessions.set(id, now + SESSION_MS);
    res.cookie(COOKIE, id, { ...COOKIE_OPTIONS, maxAge: SESSION_MS }).json({ signedIn: true });
  });
  router.post("/logout", (req, res) => {
    if (!browserWriteAllowed(req)) return res.status(403).json({ error: "Use sign-out from this dashboard." });
    sessions.delete(sessionId(req));
    res.clearCookie(COOKIE, COOKIE_OPTIONS).json({ signedIn: false });
  });

  function guard(req, res, next) {
    res.set("Cache-Control", "no-store");
    if (!configured) return res.status(503).json({ error: "Owner sign-in is not configured on the server." });
    if (validSession(req)) {
      if (!["GET", "HEAD"].includes(req.method) && !browserWriteAllowed(req)) {
        return res.status(403).json({ error: "Use the signed-in dashboard to change workflows." });
      }
      return next();
    }
    const auth = req.get("Authorization") || "";
    if (auth.startsWith("Bearer ") && matches(auth.slice(7))) return next();
    return res.status(401).json({ error: "Sign in as the owner to use server workflows." });
  }
  return { configured, router, guard };
}
