const DEFAULTS = Object.freeze({ rsiPeriod: 14, emaFast: 12, emaSlow: 26, macdSignal: 9, atrPeriod: 14, volumePeriod: 20 });
const MAX_CANDLES = 5000;

function period(value, name, max) {
  if (!Number.isInteger(value) || value < 2 || value > max) {
    throw new RangeError(`${name} deve ser inteiro entre 2 e ${max}`);
  }
  return value;
}

function normalizeCandles(input) {
  if (!Array.isArray(input) || input.length < 2 || input.length > MAX_CANDLES) {
    throw new TypeError(`Informe entre 2 e ${MAX_CANDLES} candles`);
  }
  return input.map((candle, index) => {
    if (!candle || typeof candle !== "object" || Array.isArray(candle)) {
      throw new TypeError(`Candle ${index + 1} inválido`);
    }
    const { open, high, low, close, volume = 0 } = candle;
    if (![open, high, low, close, volume].every(Number.isFinite) ||
        open <= 0 || high <= 0 || low <= 0 || close <= 0 || volume < 0 ||
        high < Math.max(open, close, low) || low > Math.min(open, close, high)) {
      throw new TypeError(`OHLCV inválido no candle ${index + 1}`);
    }
    return { open, high, low, close, volume };
  });
}

function ema(values, length) {
  const output = Array(values.length).fill(null);
  if (values.length < length) return output;
  const alpha = 2 / (length + 1);
  let current = values.slice(0, length).reduce((sum, value) => sum + value, 0) / length;
  output[length - 1] = current;
  for (let i = length; i < values.length; i++) {
    current = values[i] * alpha + current * (1 - alpha);
    output[i] = current;
  }
  return output;
}

function rsi(values, length) {
  const output = Array(values.length).fill(null);
  if (values.length <= length) return output;
  let gains = 0, losses = 0;
  for (let i = 1; i <= length; i++) {
    const change = values[i] - values[i - 1];
    gains += Math.max(0, change);
    losses += Math.max(0, -change);
  }
  let averageGain = gains / length, averageLoss = losses / length;
  const calculate = () => averageLoss === 0
    ? (averageGain === 0 ? 50 : 100)
    : 100 - 100 / (1 + averageGain / averageLoss);
  output[length] = calculate();
  for (let i = length + 1; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    averageGain = (averageGain * (length - 1) + Math.max(0, change)) / length;
    averageLoss = (averageLoss * (length - 1) + Math.max(0, -change)) / length;
    output[i] = calculate();
  }
  return output;
}

function atr(candles, length) {
  const ranges = candles.map((candle, index) => {
    if (index === 0) return candle.high - candle.low;
    const previousClose = candles[index - 1].close;
    return Math.max(
      candle.high - candle.low,
      Math.abs(candle.high - previousClose),
      Math.abs(candle.low - previousClose)
    );
  });
  const output = Array(ranges.length).fill(null);
  if (ranges.length < length) return output;
  let current = ranges.slice(0, length).reduce((sum, value) => sum + value, 0) / length;
  output[length - 1] = current;
  for (let i = length; i < ranges.length; i++) {
    current = (current * (length - 1) + ranges[i]) / length;
    output[i] = current;
  }
  return output;
}

function lastValue(values) {
  for (let i = values.length - 1; i >= 0; i--) if (values[i] !== null) return values[i];
  return null;
}

export function analyzeCandles(input, options = {}) {
  const candles = normalizeCandles(input);
  const config = {
    rsiPeriod: period(options.rsiPeriod ?? DEFAULTS.rsiPeriod, "rsiPeriod", 100),
    emaFast: period(options.emaFast ?? DEFAULTS.emaFast, "emaFast", 200),
    emaSlow: period(options.emaSlow ?? DEFAULTS.emaSlow, "emaSlow", 300),
    macdSignal: period(options.macdSignal ?? DEFAULTS.macdSignal, "macdSignal", 100),
    atrPeriod: period(options.atrPeriod ?? DEFAULTS.atrPeriod, "atrPeriod", 100),
    volumePeriod: period(options.volumePeriod ?? DEFAULTS.volumePeriod, "volumePeriod", 200)
  };
  if (config.emaFast >= config.emaSlow) throw new RangeError("emaFast deve ser menor que emaSlow");

  const closes = candles.map(candle => candle.close);
  const fast = ema(closes, config.emaFast);
  const slow = ema(closes, config.emaSlow);
  const macdLine = closes.map((_, index) =>
    fast[index] === null || slow[index] === null ? null : fast[index] - slow[index]);
  const macdStart = macdLine.findIndex(value => value !== null);
  const signalCompact = macdStart < 0
    ? [] : ema(macdLine.slice(macdStart), config.macdSignal);
  const signal = Array(macdLine.length).fill(null);
  signalCompact.forEach((value, index) => { signal[macdStart + index] = value; });
  const histogram = macdLine.map((value, index) =>
    value === null || signal[index] === null ? null : value - signal[index]);
  const rsiSeries = rsi(closes, config.rsiPeriod);
  const atrSeries = atr(candles, config.atrPeriod);

  const currentVolume = candles.at(-1).volume;
  const priorVolumes = candles.slice(-config.volumePeriod - 1, -1).map(candle => candle.volume);
  const averagePriorVolume = priorVolumes.length
    ? priorVolumes.reduce((sum, value) => sum + value, 0) / priorVolumes.length
    : null;
  const relativeVolume = priorVolumes.length !== config.volumePeriod ||
    averagePriorVolume === null || averagePriorVolume === 0
    ? null : currentVolume / averagePriorVolume;

  const currentClose = closes.at(-1);
  const currentEmaFast = lastValue(fast);
  const currentEmaSlow = lastValue(slow);
  const currentMacd = lastValue(macdLine);
  const currentSignal = lastValue(signal);
  const currentRsi = lastValue(rsiSeries);

  return {
    candleCount: candles.length,
    latest: { close: currentClose, volume: currentVolume },
    indicators: {
      rsi: { period: config.rsiPeriod, value: currentRsi,
        interpretation: currentRsi === null ? "dados_insuficientes" :
          currentRsi >= 70 ? "faixa_alta" : currentRsi <= 30 ? "faixa_baixa" : "faixa_intermediaria" },
      ema: { fastPeriod: config.emaFast, slowPeriod: config.emaSlow,
        fast: currentEmaFast, slow: currentEmaSlow,
        relationship: currentEmaFast === null || currentEmaSlow === null ? "dados_insuficientes" :
          currentEmaFast > currentEmaSlow ? "rapida_acima_da_lenta" :
          currentEmaFast < currentEmaSlow ? "rapida_abaixo_da_lenta" : "iguais" },
      macd: { line: currentMacd, signal: currentSignal, histogram: lastValue(histogram),
        relationship: currentMacd === null || currentSignal === null ? "dados_insuficientes" :
          currentMacd > currentSignal ? "linha_acima_do_sinal" :
          currentMacd < currentSignal ? "linha_abaixo_do_sinal" : "iguais" },
      atr: { period: config.atrPeriod, value: lastValue(atrSeries) },
      volume: { current: currentVolume, averagePrevious: averagePriorVolume, relative: relativeVolume }
    },
    dataQuality: {
      validatedOHLCV: true,
      missingCandles: "Não detectável sem timestamps e intervalo esperado.",
      limitations: ["Indicadores atrasados e sujeitos a falsos sinais.", "Não considera taxas, slippage ou liquidez."]
    },
    safety: "Análise técnica descritiva; não é recomendação de compra ou venda."
  };
}
