const KEYWORDS = new Set(["const","let","var","function","return","if","else","for","while","class","import","export","async","await","new","try","catch","throw"]);
export function tokenize(source) {
  if (typeof source !== "string") throw new TypeError("source deve ser texto");
  const pattern = /(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b[A-Za-z_$][\w$]*\b|\b\d+(?:\.\d+)?\b|===|!==|=>|==|!=|<=|>=|&&|\|\||\+\+|--|[^\s])/g;
  return [...source.matchAll(pattern)].map(([value, index]) => ({
    value, index,
    type: value.startsWith("//") || value.startsWith("/*") ? "comment" :
      /^["']/.test(value) ? "string" : /^\d/.test(value) ? "number" :
      /^[A-Za-z_$]/.test(value) ? (KEYWORDS.has(value) ? "keyword" : "identifier") : "symbol"
  }));
}
export function analyzeSource(source, language = "javascript") {
  const tokens = tokenize(source), counts = {};
  for (const token of tokens) counts[token.type] = (counts[token.type] || 0) + 1;
  const errors = [];
  if (!source.trim()) errors.push({ code:"EMPTY_SOURCE", message:"Arquivo vazio." });
  if (language === "javascript") {
    const opens=(source.match(/[({[]/g)||[]).length, closes=(source.match(/[)}\]]/g)||[]).length;
    if (opens !== closes) errors.push({code:"DELIMITER_COUNT",message:"Quantidade de delimitadores difere; confirme com parser."});
  }
  return { tokenCount:tokens.length, counts, tokens, errors, note:"Análise lexical heurística; não é compilação." };
}
