import test from "node:test";
import assert from "node:assert/strict";
import { generateCandidates, compareCandidates } from "./solution-lab.js";

test("gera alternativas de ordenação sem executar código", () => {
  const candidates = generateCandidates("sortNumbers");
  assert.equal(candidates.length, 2);
  assert.ok(candidates.every(item => item.executable === false));
  assert.match(candidates[0].code, /function solve/);
});

test("binary search declara pré-condição de entrada ordenada", () => {
  const [candidate] = generateCandidates("binarySearch");
  assert.match(candidate.assumptions.join(" "), /ordenada/);
  assert.match(candidate.time, /O\(log n\)/);
});

test("rejeita tarefas e linguagens não suportadas", () => {
  assert.throws(() => generateCandidates("inventar"), /não suportada/);
  assert.throws(() => generateCandidates("sortNumbers", {language:"python"}), /somente JavaScript/);
});

test("compara candidatos com classificação determinística", () => {
  const candidates = generateCandidates("uniqueValues");
  const ranked = compareCandidates(candidates);
  assert.equal(ranked[0].name, "set-deduplication");
  assert.equal(ranked[0].position, 1);
  assert.equal(ranked[1].position, 2);
});

test("rejeita estruturas inválidas", () => {
  assert.throws(() => compareCandidates([]), /candidatos/);
  assert.throws(() => compareCandidates([{code:3}]), /inválido/);
});
