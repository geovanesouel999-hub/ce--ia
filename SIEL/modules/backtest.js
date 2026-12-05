const MAX_CANDLES = 5000;

function validateCandles(input) {
  if (!Array.isArray(input) || input.length < 3 || input.length > MAX_CANDLES) {
    throw new TypeError(`Informe entre 3 e ${MAX_CANDLES} candles`);
  }
  return input.map((c, i) => {
    if (!c || typeof c !== "object" || Array.isArray(c)) throw new TypeError(`Candle ${i + 1} inválido`);
    const { open, high, low, close, volume = 0 } = c;
    if (![open, high, low, close, volume].every(Number.isFinite) ||
        open <= 0 || high < Math.max(open, close, low) ||
        low > Math.min(open, close, high) || volume < 0) {
      throw new TypeError(`OHLCV inválido no candle ${i + 1}`);
    }
    return { open, high, low, close, volume };
  });
}

function validateOptions(options) {
  const fastPeriod = options.fastPeriod ?? 12;
  const slowPeriod = options.slowPeriod ?? 26;
  const initialCapital = options.initialCapital ?? 10000;
  const feeBps = options.feeBps ?? 10;
  const slippageBps = options.slippageBps ?? 5;
  const positionFraction = options.positionFraction ?? 1;
  if (!Number.isInteger(fastPeriod) || fastPeriod < 2 || fastPeriod > 200 ||
      !Number.isInteger(slowPeriod) || slowPeriod < 3 || slowPeriod > 500 ||
      fastPeriod >= slowPeriod) throw new RangeError("Períodos EMA inválidos: fastPeriod deve ser menor que slowPeriod.");
  if (!Number.isFinite(initialCapital) || initialCapital <= 0 || initialCapital > 1e12) {
    throw new RangeError("initialCapital deve ser positivo e no máximo 1e12.");
  }
  if (!Number.isFinite(feeBps) || feeBps < 0 || feeBps > 1000 ||
      !Number.isFinite(slippageBps) || slippageBps < 0 || slippageBps > 1000) {
    throw new RangeError("Taxas e slippage devem estar entre 0 e 1000 bps.");
  }
  if (!Number.isFinite(positionFraction) || positionFraction <= 0 || positionFraction > 1) {
    throw new RangeError("positionFraction deve estar entre 0 (exclusivo) e 1.");
  }
  return { fastPeriod, slowPeriod, initialCapital, feeBps, slippageBps, positionFraction };
}

function ema(values, length) {
  const out = Array(values.length).fill(null);
  if (values.length < length) return out;
  let current = values.slice(0, length).reduce((a, b) => a + b, 0) / length;
  out[length - 1] = current;
  const alpha = 2 / (length + 1);
  for (let i = length; i < values.length; i++) {
    current = values[i] * alpha + current * (1 - alpha);
    out[i] = current;
  }
  return out;
}

/**
 * Simulação histórica somente LONG por cruzamento de EMA.
 * O sinal é calculado no fechamento e executado na abertura seguinte,
 * evitando usar informação futura para preencher a ordem simulada.
 */
export function backtestEmaCross(input, options = {}) {
  const candles = validateCandles(input);
  const config = validateOptions(options);
  const { fastPeriod, slowPeriod, initialCapital, feeBps, slippageBps, positionFraction } = config;
  const closes = candles.map(c => c.close);
  const fast = ema(closes, fastPeriod);
  const slow = ema(closes, slowPeriod);
  const feeRate = feeBps / 10000;
  const slipRate = slippageBps / 10000;
  let cash = initialCapital;
  let units = 0;
  let position = null;
  let pending = null;
  let peak = initialCapital;
  let maxDrawdown = 0;
  const trades = [];
  const equityCurve = [];

  function buy(index) {
    const referencePrice = candles[index].open;
    const fillPrice = referencePrice * (1 + slipRate);
    const budget = cash * positionFraction;
    const quantity = budget / (fillPrice * (1 + feeRate));
    const notional = quantity * fillPrice;
    const entryFee = notional * feeRate;
    cash -= notional + entryFee;
    units = quantity;
    position = { entryIndex: index, entryPrice: fillPrice, entryNotional: notional, entryFee };
  }

  function sell(index, referencePrice, reason) {
    const fillPrice = referencePrice * (1 - slipRate);
    const notional = units * fillPrice;
    const exitFee = notional * feeRate;
    const netProceeds = notional - exitFee;
    const totalCost = position.entryNotional + position.entryFee;
    const netPnl = netProceeds - totalCost;
    cash += netProceeds;
    trades.push({
      entryIndex: position.entryIndex,
      exitIndex: index,
      entryPrice: position.entryPrice,
      exitPrice: fillPrice,
      quantity: units,
      netPnl,
      returnPct: totalCost > 0 ? netPnl / totalCost * 100 : 0,
      fees: position.entryFee + exitFee,
      durationCandles: index - position.entryIndex,
      exitReason: reason
    });
    units = 0;
    position = null;
  }

  for (let i = 0; i < candles.length; i++) {
    if (pending === "buy" && !position && cash > 0) buy(i);
    else if (pending === "sell" && position) sell(i, candles[i].open, "ema_cross_down");
    pending = null;

    const equity = cash + units * candles[i].close;
    peak = Math.max(peak, equity);
    const drawdown = peak > 0 ? (peak - equity) / peak : 0;
    maxDrawdown = Math.max(maxDrawdown, drawdown);
    equityCurve.push({ index: i, equity, drawdownPct: drawdown * 100 });

    if (i + 1 < candles.length && fast[i] !== null && slow[i] !== null &&
        fast[i - 1] !== null && slow[i - 1] !== null) {
      const crossedUp = fast[i - 1] <= slow[i - 1] && fast[i] > slow[i];
      const crossedDown = fast[i - 1] >= slow[i - 1] && fast[i] < slow[i];
      if (!position && crossedUp) pending = "buy";
      if (position && crossedDown) pending = "sell";
    }
  }

  if (position) {
    sell(candles.length - 1, candles.at(-1).close, "end_of_data");
    const finalEquity = cash;
    peak = Math.max(peak, finalEquity);
    const drawdown = peak > 0 ? (peak - finalEquity) / peak : 0;
    maxDrawdown = Math.max(maxDrawdown, drawdown);
    equityCurve[equityCurve.length - 1] = {
      index: candles.length - 1, equity: finalEquity, drawdownPct: drawdown * 100
    };
  }

  const finalCapital = cash + units * candles.at(-1).close;
  const wins = trades.filter(t => t.netPnl > 0);
  const losses = trades.filter(t => t.netPnl < 0);
  const grossProfit = wins.reduce((sum, t) => sum + t.netPnl, 0);
  const grossLoss = Math.abs(losses.reduce((sum, t) => sum + t.netPnl, 0));
  const buyAndHoldReturnPct = (candles.at(-1).close / candles[0].open - 1) * 100;

  return {
    strategy: "ema_cross_long_only",
    parameters: { ...config },
    summary: {
      initialCapital,
      finalCapital,
      netProfit: finalCapital - initialCapital,
      totalReturnPct: (finalCapital / initialCapital - 1) * 100,
      buyAndHoldReturnPct,
      maxDrawdownPct: maxDrawdown * 100,
      trades: trades.length,
      winningTrades: wins.length,
      losingTrades: losses.length,
      winRatePct: trades.length ? wins.length / trades.length * 100 : 0,
      profitFactor: grossLoss === 0 ? (grossProfit > 0 ? null : 0) : grossProfit / grossLoss,
      totalFees: trades.reduce((sum, t) => sum + t.fees, 0)
    },
    trades,
    equityCurve,
    safeguards: {
      usesFutureData: false,
      execution: "Sinal no fechamento; execução simulada na abertura seguinte.",
      shortSelling: false,
      realOrdersPlaced: false,
      note: "Backtest histórico hipotético; não prevê resultados futuros. Inclui taxas e slippage configurados, mas não modela spread, liquidez, latência ou impacto de mercado."
    }
  };
}
