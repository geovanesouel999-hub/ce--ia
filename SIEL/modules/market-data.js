const BASE_URL = "https://api.binance.com/api/v3/klines";
const INTERVALS = new Set(["1m","3m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","3d","1w","1M"]);
const MAX_LIMIT = 1000;

export async function fetchKlines({ symbol, interval = "1h", limit = 200, fetchImpl = fetch, signal } = {}) {
  if (typeof symbol !== "string" || !/^[A-Z0-9]{5,20}$/.test(symbol)) {
    throw new TypeError("Símbolo inválido. Use letras e números, por exemplo BTCUSDT.");
  }
  if (!INTERVALS.has(interval)) throw new TypeError("Intervalo de candle não permitido.");
  if (!Number.isInteger(limit) || limit < 2 || limit > MAX_LIMIT) {
    throw new RangeError(`limit deve ser inteiro entre 2 e ${MAX_LIMIT}`);
  }
  const url = new URL(BASE_URL);
  url.searchParams.set("symbol", symbol);
  url.searchParams.set("interval", interval);
  url.searchParams.set("limit", String(limit));
  const response = await fetchImpl(url, {
    method: "GET",
    headers: { accept: "application/json" },
    signal
  });
  if (!response.ok) {
    const error = new Error(response.status === 429
      ? "Limite temporário da exchange atingido."
      : `Exchange indisponível (HTTP ${response.status}).`);
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }
  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > limit) {
    throw new Error("Resposta de candles inválida.");
  }
  const candles = rows.map((row, index) => {
    if (!Array.isArray(row) || row.length < 7) throw new Error(`Candle ${index + 1} malformado.`);
    const [openTime, open, high, low, close, volume, closeTime] = row;
    const candle = {
      openTime: Number(openTime),
      open: Number(open),
      high: Number(high),
      low: Number(low),
      close: Number(close),
      volume: Number(volume),
      closeTime: Number(closeTime)
    };
    if (!Number.isSafeInteger(candle.openTime) || !Number.isSafeInteger(candle.closeTime) ||
        ![candle.open, candle.high, candle.low, candle.close, candle.volume].every(Number.isFinite) ||
        candle.open <= 0 || candle.high < Math.max(candle.open, candle.close, candle.low) ||
        candle.low > Math.min(candle.open, candle.close) || candle.volume < 0 ||
        candle.closeTime < candle.openTime) {
      throw new Error(`OHLCV inválido no candle ${index + 1}.`);
    }
    return candle;
  });
  for (let i = 1; i < candles.length; i++) {
    if (candles[i].openTime <= candles[i - 1].openTime) {
      throw new Error("Candles fora de ordem ou com timestamps duplicados.");
    }
  }
  return {
    exchange: "Binance public market data",
    symbol,
    interval,
    count: candles.length,
    candles,
    fetchedAt: new Date().toISOString(),
    note: "Dados públicos; o último candle pode ainda estar em formação."
  };
}
