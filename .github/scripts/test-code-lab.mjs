import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const source = fs.readFileSync("SIEL/worker.js", "utf8");
const start = source.indexOf("function validateCodeSnippet(language, source) {");
const end = source.indexOf("\n}\n\nexport default", start);
assert.ok(start >= 0 && end > start, "validator function must exist");
const implementation = source.slice(start, end + 2) + "\nglobalThis.validateCodeSnippet = validateCodeSnippet;";
const context = vm.createContext({ TextEncoder, JSON, Error });
vm.runInContext(implementation, context, { timeout: 1000 });
const validate = context.validateCodeSnippet;

for (const language of ["javascript", "json", "html", "css"]) {
  const result = validate(language, language === "json" ? '{"ok":true}' : "sample");
  assert.equal(result.language, language);
  assert.equal(result.execution, "not_executed");
  console.log("PASS supported language:", language);
}

assert.throws(() => validate("python", "print(1)"), /Linguagem não suportada/);
assert.throws(() => validate("javascript", "  "), /código está vazio/);
assert.throws(() => validate("javascript", "a".repeat(20001)), /excede 20 KB/);
assert.throws(() => validate("javascript", "á".repeat(10001)), /excede 20 KB/);
assert.equal(validate("javascript", "a".repeat(20000)).bytes, 20000);
console.log("PASS 20 KB UTF-8 boundary");

const invalidJson = validate("json", '{"broken":');
assert.equal(invalidJson.accepted, false);
assert.match(invalidJson.findings[0].message, /JSON inválido/);
assert.equal(validate("json", '{"valid":true}').accepted, true);
console.log("PASS JSON parser accepts valid and rejects invalid input");

for (const snippet of ["eval('1')", "new Function('return 1')", "import('x')", "WebAssembly.compile(x)", "process.binding('x')"]) {
  const result = validate("javascript", snippet);
  assert.equal(result.accepted, false, "must block: " + snippet);
}
console.log("PASS dynamic execution and process access are blocked");

assert.throws(() => validate("javascript", "a\u0000b"), /caractere nulo/);
assert.equal(validate("html", "<script>alert(1)</script>").findings[0].severity, "warning");
console.log("PASS null byte and embedded script warnings");

console.log("\nCode lab functional tests passed.");
