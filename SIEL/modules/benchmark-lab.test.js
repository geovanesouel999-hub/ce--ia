import test from "node:test";
import assert from "node:assert/strict";
import { generateCandidates } from "./solution-lab.js";
import { benchmarkCandidates } from "./benchmark-lab.js";

test("benchmark mede somente candidatos permitidos e verifica resultados", () => {
  const candidates = generateCandidates("sortNumbers");
  const result = benchmarkCandidates("sortNumbers", candidates, {size:100,repetitions:3});
  assert.equal(result.results.length, 2);
  assert.ok(result.results.every(item => item.passed));
  assert.ok(result.results.every(item => item.samplesMs.length === 3));
  assert.match(result.execution, /nenhum código fornecido/);
});

test("benchmark encontra candidato não autorizado sem executá-lo", () => {
  const result = benchmarkCandidates("sortNumbers", [{name:"user-code",code:"throw new Error()"}]);
  assert.equal(result.results[0].passed, false);
  assert.match(result.results[0].reason, /não permitida/);
});

test("valida limites de entrada e repetições", () => {
  const candidates = generateCandidates("uniqueValues");
  assert.throws(() => benchmarkCandidates("uniqueValues", candidates, {size:0}), /size/);
  assert.throws(() => benchmarkCandidates("uniqueValues", candidates, {size:100001}), /size/);
  assert.throws(() => benchmarkCandidates("uniqueValues", candidates, {repetitions:10}), /repetitions/);
});

test("confere busca binária em dados ordenados", () => {
  const candidates = generateCandidates("binarySearch");
  const result = benchmarkCandidates("binarySearch", candidates, {size:1000,repetitions:2});
  assert.equal(result.results[0].passed, true);
});

test("limita algoritmo quadrático para evitar custo excessivo", () => {
  const result = benchmarkCandidates("uniqueValues", [{name:"filter-indexof"}], {size:5001,repetitions:1});
  assert.equal(result.results[0].passed, false);
  assert.match(result.results[0].reason, /5.000/);
});


test("benchmark rejeita propriedades herdadas como implementações", () => {
  for (const name of ["constructor", "toString", "__proto__"]) {
    const result = benchmarkCandidates("sortNumbers", [{name}], {size:10,repetitions:1});
    assert.equal(result.results[0].passed, false);
    assert.match(result.results[0].reason, /não permitida/);
  }
});
