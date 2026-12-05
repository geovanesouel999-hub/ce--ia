import test from "node:test";
import assert from "node:assert/strict";
import { createLearningLedger } from "./learning-ledger.js";

test("registra resultados e recomenda estratégia com maior taxa de sucesso", () => {
  const ledger = createLearningLedger();
  ledger.recordAttempt({task:"corrigir-parser",strategy:"tokenizacao",outcome:"success",durationMs:12});
  ledger.recordAttempt({task:"corrigir-parser",strategy:"regex",outcome:"failure",errorCode:"INPUT_INVALIDO"});
  ledger.recordAttempt({task:"corrigir-parser",strategy:"tokenizacao",outcome:"success",durationMs:10});
  const summary = ledger.summarize({task:"corrigir-parser"});
  assert.equal(summary.totalAttempts,3);
  assert.equal(summary.strategies[0].strategy,"tokenizacao");
  assert.equal(summary.strategies[0].successRate,1);
  assert.deepEqual(summary.recurringFailures,[{errorCode:"INPUT_INVALIDO",count:1}]);
  assert.equal(summary.recommendation.strategy,"tokenizacao");
});

test("limita histórico e rejeita dados inválidos", () => {
  const ledger = createLearningLedger({maxEntries:2});
  ledger.recordAttempt({task:"t",strategy:"a",outcome:"success"});
  ledger.recordAttempt({task:"t",strategy:"b",outcome:"failure"});
  ledger.recordAttempt({task:"t",strategy:"c",outcome:"success"});
  assert.equal(ledger.history({limit:10}).length,2);
  assert.throws(() => ledger.recordAttempt({task:"t",strategy:"a",outcome:"unknown"}), /outcome/);
  assert.throws(() => createLearningLedger({maxEntries:0}), /maxEntries/);
});

test("filtra tarefas e limpa memória explicitamente", () => {
  const ledger = createLearningLedger();
  ledger.recordAttempt({task:"A",strategy:"x",outcome:"success"});
  ledger.recordAttempt({task:"B",strategy:"y",outcome:"failure"});
  assert.equal(ledger.summarize({task:"A"}).totalAttempts,1);
  assert.deepEqual(ledger.clear(),{removed:2});
  assert.equal(ledger.summarize().totalAttempts,0);
});
