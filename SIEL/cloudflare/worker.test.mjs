import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

test("health reports Siel service without claiming persistent memory", async () => {
  const response = await worker.fetch(new Request("https://siel.example/health"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, "siel");
  assert.equal(body.memory, "client_supplied_context_only");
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
  assert.deepEqual(await response.json(), { answer: "Olá.", model: modelUsed });
});
