import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCandles } from "./technical-analysis.js";

function candles(closes, volumes = closes.map(() => 10)) {
  return closes.map((close, index) => ({
    open: close, high: close + 1, low: close - 1, close, volume: volumes[index]
  }));
}

test("calcula RSI em série de alta e mantém faixa válida", () => {
  const report = analyzeCandles(candles(Array.from({ length: 40 }, (_, i) => 100 + i)));
  assert.equal(report.indicators.rsi.value, 100);
  assert.equal(report.indicators.rsi.interpretation, "faixa_alta");
});

test("calcula RSI neutro em preços constantes", () => {
  const report = analyzeCandles(candles(Array(40).fill(100)));
  assert.equal(report.indicators.rsi.value, 50);
});

test("produz EMA, MACD, ATR e volume relativo", () => {
  const prices = Array.from({ length: 60 }, (_, i) => 100 + i * 0.5 + Math.sin(i));
  const volumes = prices.map((_, i) => i === 59 ? 30 : 10);
  const report = analyzeCandles(candles(prices, volumes));
  assert.notEqual(report.indicators.ema.fast, null);
  assert.notEqual(report.indicators.macd.histogram, null);
  assert.ok(report.indicators.atr.value > 0);
  assert.equal(report.indicators.volume.relative, 3);
});

test("informa dados insuficientes sem inventar valores", () => {
  const report = analyzeCandles(candles([100, 101, 102, 103]));
  assert.equal(report.indicators.rsi.value, null);
  assert.equal(report.indicators.macd.line, null);
});

test("rejeita OHLCV inconsistente e períodos inválidos", () => {
  assert.throws(() => analyzeCandles([{ open: 10, high: 9, low: 8, close: 10, volume: 1 }, { open: 10, high: 11, low: 9, close: 10 }]), /OHLCV inválido/);
  assert.throws(() => analyzeCandles(candles([100, 101, 102]), { emaFast: 30, emaSlow: 20 }), /emaFast deve ser menor/);
  assert.throws(() => analyzeCandles(candles([100, 101]), { rsiPeriod: 1 }), /rsiPeriod/);
});
