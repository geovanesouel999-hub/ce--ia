const DEFAULT_MAX_ENTRIES = 500;
const MAX_TEXT = 160;

function cleanText(value, field) {
  if (typeof value !== "string" || !value.trim() || value.length > MAX_TEXT) {
    throw new TypeError(`${field} deve ser texto entre 1 e ${MAX_TEXT} caracteres`);
  }
  return value.trim();
}

export function createLearningLedger({ maxEntries = DEFAULT_MAX_ENTRIES } = {}) {
  if (!Number.isInteger(maxEntries) || maxEntries < 1 || maxEntries > 5000) {
    throw new RangeError("maxEntries deve estar entre 1 e 5000");
  }
  const entries = [];

  return {
    recordAttempt(attempt) {
      if (!attempt || typeof attempt !== "object" || Array.isArray(attempt)) {
        throw new TypeError("Tentativa inválida");
      }
      const outcome = attempt.outcome;
      if (outcome !== "success" && outcome !== "failure") {
        throw new TypeError("outcome deve ser success ou failure");
      }
      const entry = {
        task: cleanText(attempt.task, "task"),
        strategy: cleanText(attempt.strategy, "strategy"),
        outcome,
        errorCode: outcome === "failure" && typeof attempt.errorCode === "string"
          ? attempt.errorCode.trim().slice(0, 80) : null,
        durationMs: Number.isFinite(attempt.durationMs) && attempt.durationMs >= 0
          ? Math.round(attempt.durationMs * 100) / 100 : null,
        createdAt: typeof attempt.createdAt === "string" && !Number.isNaN(Date.parse(attempt.createdAt))
          ? new Date(attempt.createdAt).toISOString() : new Date().toISOString()
      };
      entries.push(Object.freeze(entry));
      if (entries.length > maxEntries) entries.splice(0, entries.length - maxEntries);
      return { ...entry, totalRecorded: entries.length };
    },

    summarize({ task } = {}) {
      const selected = task === undefined ? entries : entries.filter(item => item.task === task);
      const groups = new Map();
      for (const item of selected) {
        const key = item.strategy;
        const group = groups.get(key) ?? { strategy:key, attempts:0, successes:0, failures:0, durations:[] };
        group.attempts++;
        if (item.outcome === "success") group.successes++;
        else group.failures++;
        if (item.durationMs !== null) group.durations.push(item.durationMs);
        groups.set(key, group);
      }
      const strategies = [...groups.values()].map(group => ({
        strategy:group.strategy,
        attempts:group.attempts,
        successes:group.successes,
        failures:group.failures,
        successRate: Number((group.successes / group.attempts).toFixed(4)),
        averageDurationMs: group.durations.length
          ? Number((group.durations.reduce((sum, value) => sum + value, 0) / group.durations.length).toFixed(2))
          : null
      })).sort((a,b) => b.successRate-a.successRate || b.attempts-a.attempts);
      const failures = new Map();
      for (const item of selected) {
        if (item.outcome !== "failure") continue;
        const key = item.errorCode || "erro_nao_classificado";
        failures.set(key, (failures.get(key) || 0) + 1);
      }
      const recurringFailures = [...failures.entries()]
        .map(([errorCode,count]) => ({errorCode,count}))
        .sort((a,b) => b.count-a.count || a.errorCode.localeCompare(b.errorCode));
      return {
        task: task ?? null,
        totalAttempts:selected.length,
        successes:selected.filter(item => item.outcome === "success").length,
        failures:selected.filter(item => item.outcome === "failure").length,
        strategies,
        recurringFailures,
        recommendation: strategies.length
          ? { strategy:strategies[0].strategy, basis:"Maior taxa observada de sucesso; amostra pode ser pequena." }
          : null,
        learningMode:"Memória estatística descritiva de tentativas registradas; não altera nem treina o modelo."
      };
    },

    history({ limit = 50, task } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
        throw new RangeError("limit deve estar entre 1 e 200");
      }
      return entries.filter(item => task === undefined || item.task === task)
        .slice(-limit).reverse().map(item => ({...item}));
    },

    clear() {
      const removed = entries.length;
      entries.length = 0;
      return { removed };
    }
  };
}
