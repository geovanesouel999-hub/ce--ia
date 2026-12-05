const TASKS = {
  sortNumbers: [
    {name:"merge-sort",time:"O(n log n)",space:"O(n)",rank:2,code:"function solve(values) {\n  if (values.length < 2) return [...values];\n  const mid = Math.floor(values.length / 2);\n  const left = solve(values.slice(0, mid));\n  const right = solve(values.slice(mid));\n  const out = [];\n  let i = 0, j = 0;\n  while (i < left.length && j < right.length) out.push(left[i] <= right[j] ? left[i++] : right[j++]);\n  return out.concat(left.slice(i), right.slice(j));\n}"},
    {name:"native-sort-copy",time:"O(n log n) típico",space:"O(n)",rank:1,code:"function solve(values) {\n  return [...values].sort((a, b) => a - b);\n}"}
  ],
  linearSearch: [
    {name:"linear-search",time:"O(n)",space:"O(1)",rank:1,code:"function solve(values, target) {\n  for (let i = 0; i < values.length; i++) if (values[i] === target) return i;\n  return -1;\n}"}
  ],
  binarySearch: [
    {name:"binary-search",time:"O(log n)",space:"O(1)",rank:1,code:"function solve(sortedValues, target) {\n  let low = 0, high = sortedValues.length - 1;\n  while (low <= high) {\n    const mid = low + Math.floor((high - low) / 2);\n    if (sortedValues[mid] === target) return mid;\n    if (sortedValues[mid] < target) low = mid + 1; else high = mid - 1;\n  }\n  return -1;\n}"}
  ],
  uniqueValues: [
    {name:"set-deduplication",time:"O(n) médio",space:"O(n)",rank:1,code:"function solve(values) {\n  return [...new Set(values)];\n}"},
    {name:"filter-indexof",time:"O(n²)",space:"O(n)",rank:2,code:"function solve(values) {\n  return values.filter((value, index) => values.indexOf(value) === index);\n}"}
  ]
};

export function generateCandidates(task, {language = "javascript"} = {}) {
  if (typeof task !== "string" || !Object.hasOwn(TASKS, task)) throw new TypeError("Tarefa não suportada");
  if (language !== "javascript") throw new TypeError("Nesta versão, somente JavaScript é suportado");
  return TASKS[task].map(({rank, ...candidate}) => ({
    task, language, ...candidate,
    assumptions: task === "binarySearch" ? ["A entrada precisa estar ordenada em ordem crescente"] : [],
    executable: false,
    note: "Código apresentado para revisão; não foi executado."
  }));
}

export function compareCandidates(candidates) {
  if (!Array.isArray(candidates) || candidates.length === 0) throw new TypeError("Informe candidatos");
  const normalized = candidates.map((candidate, index) => {
    if (!candidate || typeof candidate !== "object" || typeof candidate.code !== "string" ||
        typeof candidate.time !== "string" || typeof candidate.space !== "string") {
      throw new TypeError(`Candidato ${index + 1} inválido`);
    }
    const complexityPenalty = candidate.time.includes("O(n²)") || candidate.time.includes("O(n * n)") ? 30 :
      candidate.time.includes("O(n log n)") ? 12 :
      candidate.time.includes("O(log n)") ? 5 :
      candidate.time.includes("O(n)") ? 10 : 20;
    const lengthPenalty = Math.min(20, Math.ceil(candidate.code.length / 250));
    const score = Math.max(0, 100 - complexityPenalty - lengthPenalty);
    return {name:candidate.name || `candidato-${index + 1}`, time:candidate.time, space:candidate.space, score,
      codeLength:candidate.code.length, reviewOnly:true};
  });
  return normalized.sort((a,b) => b.score-a.score || a.codeLength-b.codeLength)
    .map((candidate,index) => ({...candidate, position:index+1}));
}
