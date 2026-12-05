import test from "node:test";
import assert from "node:assert/strict";
import { runRegressionSuite } from "./regression-lab.js";

test("regressões cobrem casos-limite das quatro tarefas", () => {
  for (const task of ["sortNumbers","linearSearch","binarySearch","uniqueValues"]) {
    const report = runRegressionSuite(task);
    assert.ok(report.results.length > 0);
    assert.ok(report.results.every(result => result.status === "pass"));
    assert.ok(report.results.every(result => result.failed === 0));
  }
});

test("candidato desconhecido fica inconclusivo e não é executado", () => {
  const report = runRegressionSuite("sortNumbers", ["not-allowlisted"]);
  assert.equal(report.results[0].status, "inconclusive");
  assert.equal(report.results[0].passed, 0);
});

test("rejeita tarefa e listas inválidas", () => {
  assert.throws(() => runRegressionSuite("unknown"), /não suportada/);
  assert.throws(() => runRegressionSuite("sortNumbers", []), /nomes/);
  assert.throws(() => runRegressionSuite("sortNumbers", ["merge-sort","merge-sort"]), /nomes/);
});

test("classifica falha funcional sem aceitar código externo", () => {
  const report = runRegressionSuite("linearSearch", ["linear-search"]);
  assert.equal(report.results[0].status, "pass");
  assert.match(report.execution, /nunca é executado/);
});
