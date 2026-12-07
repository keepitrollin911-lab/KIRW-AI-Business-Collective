import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import net from "node:net";
const key = "test-only-owner-token-for-local-tests";

async function withServer(token, fn) {
  const listener = net.createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const child = spawn(process.execPath, ["phase-2-multi-agent-engine/server/index.js"], {
    env: { ...process.env, PORT: String(port), KIRW_OWNER_TOKEN: token,
      ALLOW_PAID_AI: "false", FREE_AI_1_CONFIRMED_FREE: "false", FREE_AI_2_CONFIRMED_FREE: "false",
      FREE_AI_3_CONFIRMED_FREE: "false" }, stdio: "ignore",
  });
  try {
    const request = (path, options) => fetch("http://127.0.0.1:" + port + path, options);
    for (let i = 0; i < 60; i++) {
      const response = await request("/health").catch(() => null);
      if (response?.ok) return await fn(request);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.fail("server did not start");
  } finally { child.kill(); }
}
const post = (payload, headers = {}) => ({
  method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(payload),
});

test("workflow routes fail closed without a configured owner key", () => withServer("", async request => {
  for (const path of ["/api/jobs", "/api/content/jobs"]) assert.equal((await request(path)).status, 503);
  for (const path of ["/api/run", "/api/content/plan"]) assert.equal((await request(path, post({}))).status, 503);
  assert.deepEqual(await (await request("/api/owner/status")).json(), { configured: false, signedIn: false });
  assert.equal((await request("/gold-rush")).status, 200);
}));

test("owner sign-in protects both workflows and sign-out revokes the session", () => withServer(key, async request => {
  for (const path of ["/api/jobs", "/api/content/jobs"]) assert.equal((await request(path)).status, 401);
  for (const path of ["/api/run", "/api/content/plan"]) assert.equal((await request(path, post({}))).status, 401);
  assert.equal((await request("/api/owner/login", post({ token: "wrong" }))).status, 401);
  assert.equal((await request("/api/owner/login", post({ token: key }, { "Sec-Fetch-Site": "same-site" }))).status, 403);
  const login = await request("/api/owner/login", post({ token: key }));
  assert.equal(login.status, 200);
  assert.equal(login.headers.get("cache-control"), "no-store");
  const cookie = login.headers.get("set-cookie");
  assert.match(cookie, /^__Host-kirw_owner=/);
  for (const flag of ["Secure", "HttpOnly", "SameSite=Strict", "Path=/"]) assert.ok(cookie.includes(flag));
  const headers = { Cookie: cookie.split(";")[0] };
  for (const path of ["/api/jobs", "/api/content/jobs"]) {
    const r = await request(path, { headers });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), "no-store");
  }
  assert.equal((await request("/api/jobs", { headers: { Authorization: "Bearer " + key } })).status, 200);
  assert.equal((await request("/api/status").then(r=>r.json())).freeOnly, true);
  assert.equal((await request("/api/run", post({ goal: "test" }, { ...headers, "Sec-Fetch-Site": "cross-site" }))).status, 403);
  assert.equal((await request("/api/run", post({ goal: "test" }, headers))).status, 202);
  assert.equal((await request("/api/content/plan", post({ sourceUrl: "https://example.com/", title: "Test draft",
    rightsBasis: "owner", platforms: ["youtube-shorts"] }, headers))).status, 202);
  assert.equal((await request("/api/owner/logout", post({}, headers))).status, 200);
  for (const path of ["/api/jobs", "/api/content/jobs"]) assert.equal((await request(path, { headers })).status, 401);
}));
