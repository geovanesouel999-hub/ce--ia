import test from "node:test";
import assert from "node:assert/strict";
import { formatLearningExport } from "./learning-export.js";

const sample = [{task:"teste\nsegunda linha",strategy:"planilha",outcome:"success",errorCode:"",createdAt:"2026-12-05"}];

test("exporta JSON válido e remove controles", () => {
  const output = formatLearningExport([{task:"a\u0000b",strategy:"x",outcome:"success"}]);
  const parsed = JSON.parse(output);
  assert.equal(parsed[0].task, "ab");
});

test("neutraliza fórmulas em CSV e escapa aspas", () => {
  const output = formatLearningExport([{task:"=1+1",strategy:'a"b',outcome:"success"}], {format:"csv"});
  assert.match(output, /"'=1\+1"/);
  assert.match(output, /"a""b"/);
});

test("Markdown escapa separadores e normaliza quebras de linha", () => {
  const output = formatLearningExport(sample, {format:"markdown"});
  assert.match(output, /teste segunda linha/);
  assert.match(output, /planilha/);
});

test("rejeita formatos e limites desconhecidos", () => {
  assert.throws(() => formatLearningExport([], {format:"html"}), /Formato/);
  assert.throws(() => formatLearningExport([], {maxChars:20001}), /maxChars/);
  assert.throws(() => formatLearningExport(sample, {maxChars:100}), /limite/);
});

test("limita quantidade de registros exportados", () => {
  const rows = Array.from({length:510}, (_,i) => ({task:String(i)}));
  const output = formatLearningExport(rows, {format:"csv"});
  assert.equal(output.split("\\n").length, 501);
});
