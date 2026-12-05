import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile("SIEL/worker.js", "utf8");
const pluginSource = await readFile("SIEL/plugins/registry.js", "utf8");
const pluginModule = "data:text/javascript;base64," + Buffer.from(pluginSource).toString("base64");
const executableSource = source.replace('from "./plugins/registry.js"', `from "${pluginModule}"`);
const encoded = Buffer.from(executableSource).toString("base64");
const { default: worker } = await import("data:text/javascript;base64," + encoded);

const password = "FAKE_CI_PASSWORD_NOT_A_SECRET_123456";
const sessionSecret = "FAKE_CI_SESSION_SECRET_NOT_A_SECRET_1234567890";
const kv = new Map();
const pluginStates = new Map();
const pluginProposals = new Map();
const env = {
  SIEL_PASSWORD: password,
  SIEL_SESSION_SECRET: sessionSecret,
  RATE_LIMITER: { async limit() { return { success: true }; } },
  DB: {
    prepare(sql) {
      let values=[];
      return {
        bind(...args) { values=args; return this; },
        async all() { return { results: sql.includes("siel_plugin_proposals") ? [...pluginProposals.values()] : [...pluginStates].map(([id,enabled])=>({id,enabled})) }; },
        async first() { const [id]=values; return pluginStates.has(id)?{enabled:pluginStates.get(id)}:null; },
        async run() { if(sql.includes("INSERT INTO siel_plugin_proposals")) { const [id,name,category,description,capability,input_schema,status,created_at]=values; pluginProposals.set(id,{id,name,category,description,capability,input_schema,status,created_at}); } else { const [id,enabled]=values; pluginStates.set(id,enabled); } return {success:true}; }
      };
    }
  },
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

async function call(path, { method = "GET", body, cookie, authorization } = {}) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  if (authorization) headers.authorization = authorization;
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

const badLogin = await call("/api/login", { method: "POST", body: { password: password + "-invalid-ci-input" } });
check(badLogin.response.status === 401, "invalid password is rejected");

const login = await call("/api/login", { method: "POST", body: { password } });
check(login.response.status === 200 && login.data.authenticated === true, "valid login creates authenticated session");
const setCookie = login.response.headers.get("set-cookie") || "";
const cookie = setCookie.split(";")[0];
check(/^siel_session=\d+\.[a-f0-9]{64}$/.test(cookie), "session cookie is signed and structurally valid");

const session = await call("/api/session", { cookie });
check(session.response.status === 200 && session.data.authenticated === true, "session endpoint validates signed cookie");

const deviceId = "123e4567-e89b-42d3-a456-426614174000";
const pairingWithoutSession = await call("/api/device/connect", {
  method: "POST", body: { deviceId }
});
check(pairingWithoutSession.response.status === 401, "device pairing requires an authenticated Siel session");

const pairing = await call("/api/device/connect", {
  method: "POST", cookie, body: { deviceId, appVersion: "test", androidVersion: "test", deviceModel: "CI" }
});
check(pairing.response.status === 200 && typeof pairing.data.token === "string", "authenticated device pairing issues a device token");
const deviceAuthorization = "Bearer " + pairing.data.token;
const heartbeat = await call("/api/device/heartbeat", {
  method: "POST", authorization: deviceAuthorization, body: { deviceId }
});
check(heartbeat.response.status === 200 && heartbeat.data.status === "READY", "device heartbeat accepts its Bearer token without a browser session");
const deviceStatus = await call("/api/device/status?deviceId=" + deviceId, {
  authorization: deviceAuthorization
});
check(deviceStatus.response.status === 200 && deviceStatus.data.connected === true, "device status accepts its Bearer token without a browser session");
const disconnect = await call("/api/device/disconnect", {
  method: "POST", authorization: deviceAuthorization, body: { deviceId }
});
check(disconnect.response.status === 200 && disconnect.data.status === "DISCONNECTED", "device disconnect accepts its Bearer token without a browser session");

const pluginList = await call("/api/plugins", { cookie });
check(pluginList.response.status === 200 && pluginList.data.length === 7, "authenticated plugin catalog lists seven local plugins");
const pluginRun = await call("/api/plugins/chart-analysis/run", {
  method: "POST", cookie,
  body: { candles: [{ open: 10, high: 12, low: 9, close: 10 }, { open: 10, high: 13, low: 10, close: 12 }] }
});
check(pluginRun.response.status === 200 && Math.abs(pluginRun.data.result.changePercent - 20) < 1e-9, "chart plugin computes OHLCV change within floating-point tolerance");
const proposal = await call("/api/plugin-proposals", {
  method: "POST", cookie,
  body: { name: "Leitor de documentação", category: "pesquisa", description: "Resume documentação técnica.", capability: "Extrair requisitos e tópicos.", inputSchema: JSON.stringify({ text: "string" }) }
});
check(proposal.response.status === 201 && proposal.data.status === "draft", "plugin studio stores a non-executable draft proposal");
const proposalList = await call("/api/plugin-proposals", { cookie });
check(proposalList.response.status === 200 && proposalList.data.length === 1 && proposalList.data[0].input_schema.text === "string", "plugin proposal list returns validated schema");

const pluginToggle = await call("/api/plugins/chart-analysis/toggle", {
  method: "POST", cookie, body: { enabled: false }
});
check(pluginToggle.response.status === 200 && pluginToggle.data.enabled === false, "plugin can be disabled persistently");
const disabledPlugin = await call("/api/plugins/chart-analysis/run", {
  method: "POST", cookie,
  body: { candles: [{ open: 10, high: 12, low: 9, close: 10 }, { open: 10, high: 13, low: 10, close: 12 }] }
});
check(disabledPlugin.response.status === 403, "disabled plugin cannot execute");
const reenablePlugin = await call("/api/plugins/chart-analysis/toggle", {
  method: "POST", cookie, body: { enabled: true }
});
check(reenablePlugin.response.status === 200 && reenablePlugin.data.enabled === true, "plugin can be re-enabled");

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
  method: "POST", body: { language: "json", code: '{"ok":true}' }
});
check(afterLogout.response.status === 401, "private routes reject requests after logout");

console.log("\\n" + checks + " runtime checks passed.");
