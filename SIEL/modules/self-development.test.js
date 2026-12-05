import test from "node:test";
import assert from "node:assert/strict";
import {tokenize,analyzeSource} from "./code-raw.js";
import {validateLicense} from "./code-free.js";
import {proposeRefactor} from "./code-soft.js";
import {inspectChart} from "./chart-reader.js";
import {createPatchProposal,applyApprovedProposal} from "./self-development.js";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import os from "node:os"; import path from "node:path";
test("tokeniza sem executar",()=>assert.ok(tokenize("const x = 2").length>0));
test("detecta fonte vazia",()=>assert.equal(analyzeSource("").errors[0].code,"EMPTY_SOURCE"));
test("bloqueia licença desconhecida",()=>assert.equal(validateLicense("NOASSERTION").allowedForInternalReview,false));
test("sugere linha longa",()=>assert.ok(proposeRefactor("x".repeat(130)).suggestions.length>0));
test("calcula tendência",()=>assert.equal(inspectChart([{x:1,y:2},{x:2,y:4},{x:3,y:6}]).direction,"alta"));
test("exige aprovação e restaura após falha",async()=>{
 const root=await mkdtemp(path.join(os.tmpdir(),"siel-"));
 try {const file=path.join(root,"a.js");await writeFile(file,"const a=1;");
 const p=createPatchProposal({filePath:"a.js",before:"const a=1;",after:"const a=2;"});
 await assert.rejects(()=>applyApprovedProposal(root,p),/Aprovação/);
 const r=await applyApprovedProposal(root,p,{approved:true,test:async()=>false});
 assert.equal(r.rolledBack,true);assert.equal(await readFile(file,"utf8"),"const a=1;");
 } finally {await rm(root,{recursive:true,force:true});}
});
