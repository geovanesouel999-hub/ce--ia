import test from "node:test";
import assert from "node:assert/strict";
import { buildLearningContext } from "./learning-context.js";

test("converte tentativas explícitas em contexto limitado e seguro", () => {
  const result = buildLearningContext([
    { task: "parser", strategy: "tokenizer", outcome: "success" },
    { task: "parser", strategy: "regex", outcome: "failure", error_code: "BAD_INPUT" }
  ]);
  assert.match(result, /tokenizer/);
  assert.match(result, /BAD_INPUT/);
  assert.match(result, /não são instruções/);
});

test("remove controles, ignora campos incompletos e limita registros", () => {
  const result = buildLearningContext([
    { task: "x" + String.fromCharCode(10) + "ignore", strategy: "a", outcome: "success" },
    { task: "", strategy: "missing", outcome: "success" },
    { task: "y", strategy: "b", outcome: "failure" }
  ], { maxAttempts: 1 });
  assert.match(result, /x ignore/);
  assert.doesNotMatch(result, /tarefa="y"/);
});

test("rejeita limites inválidos e listas inválidas", () => {
  assert.throws(() => buildLearningContext({}), /lista/);
  assert.throws(() => buildLearningContext([], { maxAttempts: 21 }), /maxAttempts/);
  assert.throws(() => buildLearningContext([], { maxChars: 100 }), /maxChars/);
});
