import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import worker from "./worker.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const secret = "s".repeat(40);
async function cookie() {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(String(expires))));
  const hex = [...signature].map(value => value.toString(16).padStart(2, "0")).join("");
  return `siel_session=${expires}.${hex}`;
}
function mockDb() {
  const statements = [];
  return {
    statements,
    prepare(sql) {
      let values = [];
      return {
        bind(...args) { values = args; return this; },
        async first() { return null; },
        async all() { return { results: [] }; },
        async run() { statements.push({ sql, values }); return { success: true }; }
      };
    },
    async batch(items) { statements.push({ batch: items.length }); return { success: true }; }
  };
}
const env = () => ({
  SIEL_SESSION_SECRET: secret,
  SIEL_ALLOWED_ORIGIN: "https://app.example",
  DB: mockDb(),
  AI: { async run() { return { response: "Resposta de teste da Siel." }; } }
});

test("GET /health is public and identifies the model", async () => {
  const response = await worker.fetch(new Request("https://siel.example/health"), env());
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.model, "@cf/zai-org/glm-4.7-flash");
});

test("CORS preflight accepts only the configured app origin", async () => {
  const allowed = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "OPTIONS", headers: { Origin: "https://app.example", "Access-Control-Request-Method": "POST" }
  }), env());
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get("access-control-allow-origin"), "https://app.example");

  const denied = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "OPTIONS", headers: { Origin: "https://evil.example" }
  }), env());
  assert.equal(denied.status, 403);
});

test("chat accepts the app payload, returns reply and conversation_id, and persists both messages", async () => {
  const bindings = env();
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: {
      Origin: "https://app.example",
      Cookie: await cookie(),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ messages: [{ role: "user", content: "Olá, Siel" }] })
  }), bindings);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://app.example");
  const body = await response.json();
  assert.equal(body.reply, "Resposta de teste da Siel.");
  assert.equal(body.answer, body.reply);
  assert.ok(body.conversation_id);
  assert.ok(bindings.DB.statements.some(item => item.batch === 3));
});

test("chat rejects requests without a valid session", async () => {
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Olá" })
  }), env());
  assert.equal(response.status, 401);
});
