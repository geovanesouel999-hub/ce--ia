import { performance } from "node:perf_hooks";

const MAX_ITEMS = 50000;
const MAX_REPETITIONS = 9;

const implementations = {
  sortNumbers: {
    "merge-sort": values => {
      if (values.length < 2) return values.slice();
      const mid = Math.floor(values.length / 2);
      const left = implementations.sortNumbers["merge-sort"](values.slice(0, mid));
      const right = implementations.sortNumbers["merge-sort"](values.slice(mid));
      const out = [];
      let i = 0, j = 0;
      while (i < left.length && j < right.length) out.push(left[i] <= right[j] ? left[i++] : right[j++]);
      return out.concat(left.slice(i), right.slice(j));
    },
    "native-sort-copy": values => values.slice().sort((a, b) => a - b)
  },
  linearSearch: {
    "linear-search": (values, target) => {
      for (let i = 0; i < values.length; i++) if (values[i] === target) return i;
      return -1;
    }
  },
  binarySearch: {
    "binary-search": (values, target) => {
      let low = 0, high = values.length - 1;
      while (low <= high) {
        const mid = low + Math.floor((high - low) / 2);
        if (values[mid] === target) return mid;
        if (values[mid] < target) low = mid + 1;
        else high = mid - 1;
      }
      return -1;
    }
  },
  uniqueValues: {
    "set-deduplication": values => [...new Set(values)],
    "filter-indexof": values => values.filter((value, index) => values.indexOf(value) === index)
  }
};

function equal(a, b) {
  return Object.is(a, b) || (Array.isArray(a) && Array.isArray(b) &&
    a.length === b.length && a.every((value, index) => Object.is(value, b[index])));
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function buildInput(task, size) {
  if (task === "sortNumbers") return Array.from({length:size}, (_, i) => ((size - i) * 7919) % 100003);
  if (task === "uniqueValues") return Array.from({length:size}, (_, i) => i % Math.max(1, Math.floor(size / 4)));
  return Array.from({length:size}, (_, i) => i * 2);
}

function expected(task, input, target) {
  if (task === "sortNumbers") return [...input].sort((a, b) => a - b);
  if (task === "uniqueValues") return [...new Set(input)];
  if (task === "linearSearch" || task === "binarySearch") return input.indexOf(target);
  throw new TypeError("Tarefa não suportada");
}

export function benchmarkCandidates(task, candidates, {
  size = 1000,
  repetitions = 5,
  target
} = {}) {
  if (!Object.hasOwn(implementations, task)) throw new TypeError("Tarefa não suportada");
  if (!Array.isArray(candidates) || candidates.length === 0) throw new TypeError("Informe candidatos");
  if (!Number.isInteger(size) || size < 1 || size > MAX_ITEMS) throw new RangeError(`size deve estar entre 1 e ${MAX_ITEMS}`);
  if (!Number.isInteger(repetitions) || repetitions < 1 || repetitions > MAX_REPETITIONS) {
    throw new RangeError(`repetitions deve estar entre 1 e ${MAX_REPETITIONS}`);
  }

  const input = buildInput(task, size);
  const searchTarget = target === undefined ? (task === "binarySearch" ? input[Math.floor(size / 2)] : input[input.length - 1]) : target;
  const expectedValue = expected(task, input, searchTarget);
  const results = candidates.map(candidate => {
    if (!candidate || typeof candidate.name !== "string") throw new TypeError("Candidato sem nome");
    const implementation = Object.hasOwn(implementations[task], candidate.name)\n      ? implementations[task][candidate.name]\n      : undefined;
    if (!implementation) return {name:candidate.name, passed:false, reason:"Implementação não permitida para benchmark"};
    if (candidate.name === "filter-indexof" && size > 5000) {
      return {name:candidate.name, passed:false, reason:"Limite de 5.000 itens para evitar benchmark quadrático excessivo"};
    }
    const samples = [];
    let passed = true;
    for (let run = 0; run < repetitions; run++) {
      const data = input.slice();
      const start = performance.now();
      let actual;
      try {
        actual = implementation(data, searchTarget);
      } catch {
        passed = false;
        break;
      }
      const elapsed = performance.now() - start;
      if (!equal(actual, expectedValue)) { passed = false; break; }
      samples.push(Number(elapsed.toFixed(4)));
    }
    return {
      name:candidate.name,
      passed,
      ...(passed ? {medianMs:median(samples), samplesMs:samples} : {reason:"Resultado diferente do algoritmo de referência"})
    };
  });

  return {
    task, size, repetitions,
    measurement:"Tempo local observado; sujeito a aquecimento, carga do sistema e variação do runtime.",
    execution:"Somente implementações internas permitidas; nenhum código fornecido pelo usuário é executado.",
    results:results.sort((a,b) => Number(b.passed)-Number(a.passed) ||
      (a.medianMs ?? Infinity)-(b.medianMs ?? Infinity))
      .map((item,index) => ({...item, position:index+1}))
  };
}
