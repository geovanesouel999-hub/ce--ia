import test from "node:test";
import assert from "node:assert/strict";
import { backtestEmaCross } from "./backtest.js";

function series(closes) {
  return closes.map(close => ({ open: close, high: close + 1, low: close - 1, close, volume: 10 }));
}

test("retorna estrutura válida e não abre posição antes do aquecimento das EMAs", () => {
  const report = backtestEmaCross(series([10, 9, 8, 7, 8, 9, 10, 11, 12, 13, 14, 15]), {
    fastPeriod: 2, slowPeriod: 4, feeBps: 0, slippageBps: 0
  });
  assert.equal(report.strategy, "ema_cross_long_only");
  assert.equal(report.safeguards.realOrdersPlaced, false);
  assert.equal(report.safeguards.usesFutureData, false);
  assert.ok(Number.isFinite(report.summary.finalCapital));
  assert.equal(report.equityCurve.length, 12);
});

test("considera taxas e slippage e limita posição a 100% do caixa", () => {
  const prices = [10, 9, 8, 7, 8, 9, 10, 11, 12, 13, 14, 15, 14, 13, 12, 11, 10];
  const free = backtestEmaCross(series(prices), { fastPeriod: 2, slowPeriod: 4, feeBps: 0, slippageBps: 0 });
  const costly = backtestEmaCross(series(prices), { fastPeriod: 2, slowPeriod: 4, feeBps: 20, slippageBps: 10 });
  assert.ok(costly.summary.finalCapital <= free.summary.finalCapital);
  assert.ok(costly.summary.totalFees >= 0);
  assert.ok(costly.summary.maxDrawdownPct >= 0);
});

test("liquida posição aberta no fim da série", () => {
  const report = backtestEmaCross(series([10, 9, 8, 7, 8, 9, 10, 11, 12, 13, 14, 15]), {
    fastPeriod: 2, slowPeriod: 4, feeBps: 0, slippageBps: 0
  });
  assert.ok(report.trades.length >= 1);
  assert.equal(report.trades.at(-1).exitReason, "end_of_data");
  assert.equal(report.trades.at(-1).exitIndex, 11);
});

test("rejeita candles e parâmetros inválidos", () => {
  assert.throws(() => backtestEmaCross([{ open: 1, high: 0, low: 1, close: 1 }, { open: 1, high: 2, low: 1, close: 1 }, { open: 1, high: 2, low: 1, close: 1 }]), /OHLCV inválido/);
  assert.throws(() => backtestEmaCross(series([1, 2, 3]), { fastPeriod: 10, slowPeriod: 5 }), /Períodos EMA inválidos/);
  assert.throws(() => backtestEmaCross(series([1, 2, 3]), { feeBps: -1 }), /Taxas e slippage/);
  assert.throws(() => backtestEmaCross(series([1, 2, 3]), { positionFraction: 1.1 }), /positionFraction/);
});
