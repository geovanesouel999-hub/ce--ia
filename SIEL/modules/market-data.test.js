import test from "node:test";
import assert from "node:assert/strict";
import { fetchKlines } from "./market-data.js";

const row = (time, close = "101") => [
  time, "100", "102", "99", close, "12.5", time + 59999,
  "0", 10, "0", "0", "0"
];

test("busca e valida candles públicos com parâmetros permitidos", async () => {
  let requested;
  const result = await fetchKlines({
    symbol: "BTCUSDT", interval: "1m", limit: 2,
    fetchImpl: async (url, options) => {
      requested = { url: String(url), options };
      return { ok: true, json: async () => [row(1000), row(61000, "103")] };
    }
  });
  assert.equal(result.symbol, "BTCUSDT");
  assert.equal(result.candles[1].close, 103);
  assert.equal(new URL(requested.url).searchParams.get("limit"), "2");
  assert.equal(requested.options.method, "GET");
});

test("bloqueia símbolo, intervalo e limite inválidos antes da rede", async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; };
  await assert.rejects(fetchKlines({ symbol: "BTC/USDT", fetchImpl }), /Símbolo inválido/);
  await assert.rejects(fetchKlines({ symbol: "BTCUSDT", interval: "2m", fetchImpl }), /Intervalo/);
  await assert.rejects(fetchKlines({ symbol: "BTCUSDT", limit: 5000, fetchImpl }), /limit/);
  assert.equal(calls, 0);
});

test("trata indisponibilidade e limite da exchange", async () => {
  await assert.rejects(
    fetchKlines({ symbol: "BTCUSDT", fetchImpl: async () => ({ ok: false, status: 429 }) }),
    error => error.status === 429
  );
  await assert.rejects(
    fetchKlines({ symbol: "BTCUSDT", fetchImpl: async () => ({ ok: false, status: 503 }) }),
    error => error.status === 502
  );
});

test("rejeita candles fora de ordem e OHLCV inconsistente", async () => {
  await assert.rejects(fetchKlines({
    symbol: "BTCUSDT",
    fetchImpl: async () => ({ ok: true, json: async () => [row(61000), row(1000)] })
  }), /fora de ordem/);
  await assert.rejects(fetchKlines({
    symbol: "BTCUSDT",
    fetchImpl: async () => ({ ok: true, json: async () => [[1000,"100","99","98","101","1",2000],[3000,"100","102","99","101","1",4000]] })
  }), /OHLCV inválido/);
});
