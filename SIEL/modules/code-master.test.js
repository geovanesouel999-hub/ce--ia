import test from "node:test";
import assert from "node:assert/strict";
import { createCodeMaster } from "./code-master.js";
test("Code Master coordena análise e aponta revisão de licença desconhecida",()=>{
 const master=createCodeMaster();
 const report=master.analyze({source:"const total = 2;",language:"javascript"});
 assert.equal(report.language,"javascript");
 assert.ok(report.raw.tokenCount>0);
 assert.equal(report.readyForReview,false);
 assert.equal(report.chart,null);
});
test("Code Master calcula gráfico estruturado",()=>{
 const report=createCodeMaster().analyze({source:"let x = 1;",license:"MIT",chart:[{x:1,y:2},{x:2,y:3},{x:3,y:5}]});
 assert.equal(report.readyForReview,true);
 assert.equal(report.chart.direction,"alta");
});
test("Code Master não executa código-fonte",()=>{
 const report=createCodeMaster().analyze({source:"throw new Error(\"must not run\")",license:"MIT"});
 assert.ok(report.raw.tokens.length>0);
});
