import test from "node:test";
import assert from "node:assert/strict";
import { inspectChart } from "./chart-reader.js";

test("analisa tendência e média móvel", () => {
  const result = inspectChart([{x:1,y:2},{x:2,y:4},{x:3,y:6}], {windowSize:2});
  assert.equal(result.direction, "alta");
  assert.equal(result.linearSlope, 2);
  assert.deepEqual(result.movingAverage, [null,3,5]);
});

test("rejeita pontos nulos, strings e valores infinitos", () => {
  assert.throws(() => inspectChart([null,{x:2,y:3}]), /Ponto 1 inválido/);
  assert.throws(() => inspectChart([{x:"1",y:2},{x:2,y:3}]), /numéricos finitos/);
  assert.throws(() => inspectChart([{x:1,y:Infinity},{x:2,y:3}]), /numéricos finitos/);
});

test("rejeita CSV incompleto ou não numérico", () => {
  assert.throws(() => inspectChart("x,y\n1,2\n3"), /CSV/);
  assert.throws(() => inspectChart("x,y\n1,2\n3,abc"), /não numérico/);
});

test("slope é nulo quando todos os x são iguais", () => {
  const result = inspectChart([{x:1,y:2},{x:1,y:5}]);
  assert.equal(result.linearSlope, null);
});

test("windowSize precisa ser válido", () => {
  assert.throws(() => inspectChart([{x:1,y:2},{x:2,y:3}], {windowSize:1}), /windowSize/);
});
