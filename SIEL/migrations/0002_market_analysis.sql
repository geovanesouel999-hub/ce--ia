
-- Histórico enxuto de análises técnicas; não armazena credenciais nem ordens.
CREATE TABLE IF NOT EXISTS siel_market_analysis (
  id TEXT PRIMARY KEY,
  symbol TEXT NOT NULL,
  interval TEXT NOT NULL,
  candle_count INTEGER NOT NULL,
  close REAL NOT NULL,
  indicators_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_siel_market_analysis_symbol_created
  ON siel_market_analysis(symbol, created_at DESC);
