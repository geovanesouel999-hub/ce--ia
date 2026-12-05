const SUITES = {
  sortNumbers: {
    implementations: {
      "merge-sort": values => {
        if (values.length < 2) return values.slice();
        const middle = Math.floor(values.length / 2);
        const left = SUITES.sortNumbers.implementations["merge-sort"](values.slice(0, middle));
        const right = SUITES.sortNumbers.implementations["merge-sort"](values.slice(middle));
        const output = [];
        let i = 0, j = 0;
        while (i < left.length && j < right.length) {
          output.push(left[i] <= right[j] ? left[i++] : right[j++]);
        }
        return output.concat(left.slice(i), right.slice(j));
      },
      "native-sort-copy": values => values.slice().sort((a, b) => a - b)
    },
    cases: [
      {name:"empty", input:[], expected:[]},
      {name:"single-value", input:[7], expected:[7]},
      {name:"duplicates-and-negatives", input:[3,-1,3,0,-8], expected:[-8,-1,0,3,3]},
      {name:"already-sorted", input:[-2,0,4,9], expected:[-2,0,4,9]}
    ]
  },
  linearSearch: {
    implementations: {
      "linear-search": (values, target) => {
        for (let i = 0; i < values.length; i++) if (values[i] === target) return i;
        return -1;
      }
    },
    cases: [
      {name:"empty", input:[], target:1, expected:-1},
      {name:"first-match", input:[4,8,8,12], target:8, expected:1},
      {name:"last-match", input:[4,8,12], target:12, expected:2},
      {name:"missing-value", input:[4,8,12], target:7, expected:-1}
    ]
  },
  binarySearch: {
    implementations: {
      "binary-search": (values, target) => {
        let low = 0, high = values.length - 1;
        while (low <= high) {
          const middle = low + Math.floor((high - low) / 2);
          if (values[middle] === target) return middle;
          if (values[middle] < target) low = middle + 1;
          else high = middle - 1;
        }
        return -1;
      }
    },
    cases: [
      {name:"empty", input:[], target:1, expected:-1},
      {name:"single-hit", input:[5], target:5, expected:0},
      {name:"first-element", input:[1,3,5,7,9], target:1, expected:0},
      {name:"last-element", input:[1,3,5,7,9], target:9, expected:4},
      {name:"missing-value", input:[1,3,5,7,9], target:6, expected:-1}
    ]
  },
  uniqueValues: {
    implementations: {
      "set-deduplication": values => [...new Set(values)],
      "filter-indexof": values => values.filter((value, index) => values.indexOf(value) === index)
    },
    cases: [
      {name:"empty", input:[], expected:[]},
      {name:"all-unique", input:[1,2,3], expected:[1,2,3]},
      {name:"repeated-values-preserve-order", input:[3,1,3,2,1], expected:[3,1,2]},
      {name:"mixed-primitives", input:[0,"0",false,0], expected:[0,"0",false]}
    ]
  }
};

function sameValue(actual, expected) {
  return Object.is(actual, expected) || (Array.isArray(actual) && Array.isArray(expected) &&
    actual.length === expected.length && actual.every((value, index) => Object.is(value, expected[index])));
}

/**
 * Runs deterministic regression cases against built-in, allowlisted algorithms only.
 * It never evaluates or imports candidate source supplied by a caller.
 */
export function runRegressionSuite(task, candidateNames) {
  if (typeof task !== "string" || !Object.hasOwn(SUITES, task)) {
    throw new TypeError("Tarefa não suportada");
  }
  const suite = SUITES[task];
  const names = candidateNames === undefined ? Object.keys(suite.implementations) : candidateNames;
  if (!Array.isArray(names) || names.length === 0 || names.length > 10 ||
      names.some(name => typeof name !== "string") || new Set(names).size !== names.length) {
    throw new TypeError("Informe de 1 a 10 nomes de candidatos únicos");
  }

  const results = names.map(name => {
    const implementation = Object.hasOwn(suite.implementations, name) ? suite.implementations[name] : undefined;
    if (!implementation) {
      return {name, status:"inconclusive", passed:0, failed:0, total:suite.cases.length,
        reason:"Candidato fora da lista permitida; nenhuma execução realizada."};
    }
    const failures = [];
    for (const testCase of suite.cases) {
      try {
        const actual = implementation(testCase.input.slice(), testCase.target);
        if (!sameValue(actual, testCase.expected)) {
          failures.push({case:testCase.name, reason:"Resultado diferente do esperado"});
        }
      } catch {
        failures.push({case:testCase.name, reason:"A implementação interna lançou uma exceção"});
      }
    }
    return {
      name,
      status:failures.length === 0 ? "pass" : "fail",
      passed:suite.cases.length - failures.length,
      failed:failures.length,
      total:suite.cases.length,
      failures
    };
  });

  return {
    task,
    execution:"Somente algoritmos internos allowlisted; código fornecido pelo usuário nunca é executado.",
    cases:suite.cases.map(({name}) => name),
    results
  };
}
