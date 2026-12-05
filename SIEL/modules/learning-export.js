const MAX_EXPORT_CHARS = 20000;
const FORMATS = new Set(["text", "markdown", "json", "csv"]);
const FIELDS = ["task", "strategy", "outcome", "errorCode", "createdAt"];

function clean(value, max = 500) {
  if (value == null) return "";
  const text = typeof value === "string" ? value : String(value);
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, "")
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, "")
    .slice(0, max);
}

function normalizeRows(input) {
  if (!Array.isArray(input)) throw new TypeError("records deve ser uma lista");
  return input.slice(0, 500).map(record => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new TypeError("cada registro deve ser um objeto");
    }
    const row = {};
    for (const field of FIELDS) row[field] = clean(record[field], field === "task" ? 160 : 500);
    if (row.outcome && !["success", "failure", "unknown"].includes(row.outcome)) row.outcome = "unknown";
    return row;
  });
}

function csvCell(value) {
  let text = clean(value, 500).replace(/\n/g, " ");
  // Spreadsheet formula injection: neutralize formula-like text after leading whitespace.
  if (/^\s*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

/** Formats explicit learning records for safe text/Markdown/JSON/CSV export. */
export function formatLearningExport(records, { format = "json", maxChars = MAX_EXPORT_CHARS } = {}) {
  if (!FORMATS.has(format)) throw new TypeError("Formato não suportado");
  if (!Number.isInteger(maxChars) || maxChars < 100 || maxChars > MAX_EXPORT_CHARS) {
    throw new RangeError(`maxChars deve estar entre 100 e ${MAX_EXPORT_CHARS}`);
  }
  const rows = normalizeRows(records);
  let output;
  if (format === "json") {
    output = JSON.stringify(rows, null, 2);
  } else if (format === "csv") {
    output = [FIELDS.join(","), ...rows.map(row => FIELDS.map(field => csvCell(row[field])).join(","))].join("\n");
  } else if (format === "markdown") {
    const escape = value => clean(value).replace(/\|/g, "\\|").replace(/\n/g, " ").replace(/`/g, "\\`");
    output = [
      "| Tarefa | Estratégia | Resultado | Erro | Data |",
      "| --- | --- | --- | --- | --- |",
      ...rows.map(row => `| ${escape(row.task)} | ${escape(row.strategy)} | ${escape(row.outcome)} | ${escape(row.errorCode)} | ${escape(row.createdAt)} |`)
    ].join("\n");
  } else {
    output = rows.map((row, index) =>
      [`Registro ${index + 1}`, ...FIELDS.map(field => `${field}: ${row[field]}`)].join("\n")
    ).join("\n\n");
  }
  if (output.length > maxChars) throw new RangeError("Exportação excede o limite permitido");
  return output;
}
