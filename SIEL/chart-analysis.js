const finite = value => typeof value === "number" && Number.isFinite(value);

function ema(values, period) {
  if (values.length < period) return null;
  const alpha = 2 / (period + 1);
  let value = values.slice(0, period).reduce((sum, item) => sum + item, 0) / period;
  for (const item of values.slice(period)) value = alpha * item + (1 - alpha) * value;
  return value;
}

function rsi(values, period = 14) {
  if (values.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const change = values[i] - values[i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }
  let averageGain = gains / period;
  let averageLoss = losses / period;
  for (let i = period + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    averageGain = (averageGain * (period - 1) + Math.max(change, 0)) / period;
    averageLoss = (averageLoss * (period - 1) + Math.max(-change, 0)) / period;
  }
  if (averageLoss === 0) return averageGain === 0 ? 50 : 100;
  return 100 - 100 / (1 + averageGain / averageLoss);
}

export function analyzeCandles(input) {
  if (!Array.isArray(input) || input.length < 2 || input.length > 500) {
    throw new TypeError("Envie de 2 a 500 candles OHLC em ordem cronológica.");
  }
  const candles = input.map((candle, index) => {
    if (!candle || !["open", "high", "low", "close"].every(key => finite(candle[key]) && candle[key] > 0)) {
      throw new TypeError(`Candle ${index + 1}: open, high, low e close devem ser números positivos.`);
    }
    if (candle.high < Math.max(candle.open, candle.close, candle.low) || candle.low > Math.min(candle.open, candle.close, candle.high)) {
      throw new TypeError(`Candle ${index + 1}: máximas e mínimas inconsistentes.`);
    }
    return { open: candle.open, high: candle.high, low: candle.low, close: candle.close,
      volume: candle.volume === undefined ? null : candle.volume };
  });
  const closes = candles.map(c => c.close);
  const latest = candles.at(-1);
  const ema9 = ema(closes, 9);
  const ema21 = ema(closes, 21);
  const relativeStrength = rsi(closes);
  const window = candles.slice(-Math.min(20, candles.length));
  const support = Math.min(...window.map(c => c.low));
  const resistance = Math.max(...window.map(c => c.high));
  let score = 0;
  if (ema9 !== null && ema21 !== null) score += ema9 > ema21 ? 2 : ema9 < ema21 ? -2 : 0;
  if (ema9 !== null) score += latest.close > ema9 ? 1 : latest.close < ema9 ? -1 : 0;
  if (latest.close > candles[0].close) score += 1;
  if (latest.close < candles[0].close) score -= 1;
  const trend = score >= 2 ? "viés de alta" : score <= -2 ? "viés de baixa" : "lateral ou inconclusivo";
  const cautions = [];
  if (candles.length < 22) cautions.push("A série é curta; EMA21 e o contexto de tendência podem não estar disponíveis.");
  if (relativeStrength !== null && (relativeStrength >= 70 || relativeStrength <= 30)) cautions.push("RSI em zona extrema não confirma reversão; pode permanecer extremo em tendências fortes.");
  return {
    candles: candles.length,
    latestClose: latest.close,
    indicators: { ema9, ema21, rsi14: relativeStrength === null ? null : Number(relativeStrength.toFixed(2)) },
    levels: { recentSupport: support, recentResistance: resistance },
    assessment: trend,
    method: "Tendência por EMA9/EMA21 e posição do fechamento; RSI14 de Wilder; extremos dos últimos 20 candles.",
    cautions: ["Análise técnica descritiva, não é previsão nem recomendação financeira.", ...cautions]
  };
}
