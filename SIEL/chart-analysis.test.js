import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCandles } from "./chart-analysis.js";

const rising = Array.from({ length: 30 }, (_, i) => ({ open: 100 + i, high: 102 + i, low: 99 + i, close: 101 + i }));

test("analisa tendência, médias e níveis para candles válidos", () => {
  const result = analyzeCandles(rising);
  assert.equal(result.candles, 30);
  assert.equal(result.assessment, "viés de alta");
  assert.ok(result.indicators.ema9 > result.indicators.ema21);
  assert.equal(result.indicators.rsi14, 100);
  assert.equal(result.levels.recentSupport, 109);
  assert.equal(result.levels.recentResistance, 131);
  assert.ok(result.cautions.some(item => item.includes("não é previsão")));
});

test("rejeita poucas observações, volume de entrada inválido e candle inconsistente", () => {
  assert.throws(() => analyzeCandles([]), /2 a 500/);
  assert.throws(() => analyzeCandles(Array.from({ length: 501 }, (_, i) => rising[i % rising.length])), /2 a 500/);
  assert.throws(() => analyzeCandles([{ open: 1, high: 0.5, low: 0.6, close: 0.8 }, rising[1]]), /inconsistentes/);
  assert.throws(() => analyzeCandles([{ open: 1, high: 2, low: 0.5, close: NaN }, rising[1]]), /números positivos/);
});

test("marca como inconclusiva uma série sem alinhamento mínimo de tendência", () => {
  const candles = [
    { open: 100, high: 102, low: 98, close: 101 },
    { open: 101, high: 103, low: 99, close: 100 }
  ];
  assert.equal(analyzeCandles(candles).assessment, "lateral ou inconclusivo");
  assert.equal(analyzeCandles(candles).indicators.ema21, null);
});
