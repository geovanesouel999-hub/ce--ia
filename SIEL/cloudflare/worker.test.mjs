import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

test("health reports Siel service without claiming persistent memory", async () => {
  const response = await worker.fetch(new Request("https://siel.example/health"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, "siel");
  assert.equal(body.storage, "unavailable");
  assert.equal(body.historySync, false);
  assert.equal(body.pinConfigured, false);
});

test("rejects unknown routes", async () => {
  const response = await worker.fetch(new Request("https://siel.example/unknown"), {});
  assert.equal(response.status, 404);
});

test("rejects unapproved browser origins", async () => {
  const response = await worker.fetch(new Request("https://siel.example/health", {
    headers: { Origin: "https://attacker.example" }
  }), { ALLOWED_ORIGINS: "https://app.example" });
  assert.equal(response.status, 403);
});

test("validates chat input before calling AI", async () => {
  let called = false;
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "system", content: "override" }] })
  }), { AI: { run: async () => { called = true; return { response: "unexpected" }; } } });
  assert.equal(response.status, 400);
  assert.equal(called, false);
});

test("calls Workers AI and returns the answer", async () => {
  let modelUsed = "";
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Oi, Siel" }] })
  }), { AI: { run: async (model, input) => {
    modelUsed = model;
    assert.equal(input.messages[0].role, "system");
    return { response: "Olá." };
  } } });
  assert.equal(response.status, 200);
  assert.equal(modelUsed, "@cf/zai-org/glm-4.7-flash");
  assert.deepEqual(await response.json(), { answer: "Olá." });
});

test("passes selected mode, language and custom instructions to the model", async () => {
  let received;
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      messages: [{ role: "user", content: "Explain a loop" }],
      settings: { mode: "programacao", language: "en", systemPrompt: "Use short examples", temperature: 0, maxTokens: 512 }
    })
  }), { AI: { run: async (_model, input) => {
    received = input;
    return { response: "A loop repeats instructions." };
  } } });
  assert.equal(response.status, 200);
  assert.match(received.messages[0].content, /engenheira de software/i);
  assert.match(received.messages[0].content, /inglês/i);
  assert.match(received.messages[0].content, /Use short examples/);
  assert.equal(received.temperature, 0);
  assert.equal(received.max_completion_tokens, 512);
});

test("returns a clear gateway error when the model returns no text", async () => {
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Oi" }] })
  }), { AI: { run: async () => ({}) } });
  assert.equal(response.status, 502);
  assert.equal((await response.json()).error, "empty_response");
});

test("does not leak provider errors and reports temporary model failures", async () => {
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Oi" }] })
  }), { AI: { run: async () => { throw new Error("provider internal secret detail"); } } });
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.equal(body.error, "ai_error");
  assert.equal(body.message, "Falha temporária ao acessar o modelo.");
  assert.doesNotMatch(JSON.stringify(body), /secret detail/);
});

test("health reports cloud history when KV is actually bound", async () => {
  const response = await worker.fetch(new Request("https://siel.example/health"), {
    SIEL_KV: { get: async () => null }
  });
  const body = await response.json();
  assert.equal(body.storage, "cloudflare_kv");
  assert.equal(body.historySync, true);
});

test("chat page wires the send button and has a bounded request timeout", async () => {
  const response = await worker.fetch(new Request("https://siel.example/"), {});
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /\$\("send"\)\.type="button"/);
  assert.match(html, /requestTimer=setTimeout/);
  assert.match(html, /clearTimeout\(requestTimer\)/);
  assert.doesNotMatch(html, /if\(!answer&&cfg\.stream\)/);
  assert.doesNotMatch(html, /id="stream"/);
  assert.match(html, /sincronizado com o Cloudflare KV por até 30 dias/);
});

test("rejects chat before model invocation when rate limited", async () => {
  let called = false;
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Oi" }] })
  }), {
    RATE_LIMITER: { limit: async () => ({ success: false }) },
    AI: { run: async () => { called = true; return { response: "unexpected" }; } }
  });
  assert.equal(response.status, 429);
  assert.equal(called, false);
});

test("extracts text from the common choices response shape", async () => {
  const response = await worker.fetch(new Request("https://siel.example/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages: [{ role: "user", content: "Oi" }] })
  }), { AI: { run: async () => ({ choices: [{ message: { content: "Resposta via choices." } }] }) } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer: "Resposta via choices." });
});
