import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile("SIEL/worker.js", "utf8");
const encoded = Buffer.from(source).toString("base64");
const { default: worker } = await import("data:text/javascript;base64," + encoded);

const password = "test-password-only-for-ci";
const sessionSecret = "test-session-secret-only-for-ci-0123456789";
const kv = new Map();
const env = {
  SIEL_PASSWORD: password,
  SIEL_SESSION_SECRET: sessionSecret,
  RATE_LIMITER: { async limit() { return { success: true }; } },
  SIEL_KV: {
    async get(key, type) {
      const value = kv.get(key);
      if (value === undefined) return null;
      return type === "json" ? JSON.parse(value) : value;
    },
    async put(key, value) { kv.set(key, String(value)); },
    async delete(key) { kv.delete(key); }
  }
};

async function call(path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  const request = new Request("https://siel.test" + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body)
  });
  const response = await worker.fetch(request, env);
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch {}
  return { response, data };
}

let checks = 0;
function check(condition, label) {
  assert.ok(condition, label);
  checks++;
  console.log("PASS " + label);
}

const health = await call("/health");
check(health.response.status === 200 && health.data.status === "ok", "health endpoint remains public");

const unauth = await call("/api/analyze/series", { method: "POST", body: { csv: "date,value\n1,2\n2,3" } });
check(unauth.response.status === 401, "private CSV route rejects unauthenticated requests");

const noSecrets = await call("/api/login", { method: "POST", body: { password } });
check(noSecrets.response.status !== 503, "test secrets satisfy authentication configuration");

const badLogin = await call("/api/login", { method: "POST", body: { password: "wrong-password" } });
check(badLogin.response.status === 401, "invalid password is rejected");

const login = await call("/api/login", { method: "POST", body: { password } });
check(login.response.status === 200 && login.data.authenticated === true, "valid login creates authenticated session");
const setCookie = login.response.headers.get("set-cookie") || "";
const cookie = setCookie.split(";")[0];
check(/^siel_session=\d+\.[a-f0-9]{64}$/.test(cookie), "session cookie is signed and structurally valid");

const session = await call("/api/session", { cookie });
check(session.response.status === 200 && session.data.authenticated === true, "session endpoint validates signed cookie");

const csv = await call("/api/analyze/series", {
  method: "POST", cookie,
  body: { csv: 'data;valor\nA;10\nB;20\nC;30' }
});
check(csv.response.status === 200, "CSV endpoint accepts valid semicolon-delimited data");
check(csv.data.analysis?.series?.[0]?.count === 3, "CSV endpoint calculates numeric series metrics");
check(csv.data.analysis?.series?.[0]?.values?.join(",") === "10,20,30", "CSV endpoint returns chart-ready numeric values");

const malformedCsv = await call("/api/analyze/series", {
  method: "POST", cookie, body: { csv: '"data;valor\nA;10' }
});
check(malformedCsv.response.status === 422, "malformed CSV returns a controlled validation error");

const tooLargeCsv = await call("/api/analyze/series", {
  method: "POST", cookie, body: { csv: "x".repeat(100001) }
});
check(tooLargeCsv.response.status === 400, "oversized CSV is rejected");

const validJson = await call("/api/lab/validate", {
  method: "POST", cookie, body: { language: "json", code: '{"ok":true}' }
});
check(validJson.response.status === 200 && validJson.data.validation?.accepted === true, "code lab accepts valid JSON");
check(validJson.data.validation?.execution === "not_executed", "code lab never executes submitted code");

const invalidJson = await call("/api/lab/validate", {
  method: "POST", cookie, body: { language: "json", code: '{"ok":}' }
});
check(invalidJson.response.status === 200 && invalidJson.data.validation?.accepted === false, "code lab identifies invalid JSON");

const blockedJs = await call("/api/lab/validate", {
  method: "POST", cookie, body: { language: "javascript", code: 'eval("1+1")' }
});
check(blockedJs.response.status === 200 && blockedJs.data.validation?.accepted === false, "code lab blocks dynamic eval");

const unsupported = await call("/api/lab/validate", {
  method: "POST", cookie, body: { language: "python", code: "print(1)" }
});
check(unsupported.response.status === 422, "code lab rejects unsupported languages");

const tooLargeCode = await call("/api/lab/validate", {
  method: "POST", cookie, body: { language: "javascript", code: "a".repeat(20001) }
});
check(tooLargeCode.response.status === 422, "code lab enforces 20 KB UTF-8 limit");

const logout = await call("/api/logout", { method: "POST", cookie });
check(logout.response.status === 200 && /Max-Age=0/.test(logout.response.headers.get("set-cookie") || ""), "logout expires the session cookie");

const afterLogout = await call("/api/lab/validate", {
  method: "POST", cookie, body: { language: "json", code: '{"ok":true}' }
});
check(afterLogout.response.status === 401, "private routes reject requests after logout");

console.log("\\n" + checks + " runtime checks passed.");
