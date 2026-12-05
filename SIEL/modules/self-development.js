import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
const hash=value=>createHash("sha256").update(value).digest("hex");
export function createPatchProposal({filePath,before,after,reason}) {
  if(typeof filePath!=="string"||typeof before!=="string"||typeof after!=="string"||before===after) throw new TypeError("Dados inválidos");
  return {filePath,beforeHash:hash(before),after,reason:String(reason||"Melhoria proposta"),requiresApproval:true};
}
export async function applyApprovedProposal(rootDir,proposal,{approved=false,test=async()=>true}={}) {
  if(!approved) throw new Error("Aprovação explícita obrigatória");
  const root=path.resolve(rootDir),target=path.resolve(root,proposal.filePath);
  if(!target.startsWith(root+path.sep)) throw new Error("Caminho fora da raiz permitida");
  const current=await readFile(target,"utf8");
  if(hash(current)!==proposal.beforeHash) throw new Error("Arquivo mudou; gere nova proposta");
  const backupDir=path.join(root,".siel-backups"); await mkdir(backupDir,{recursive:true});
  const backup=path.join(backupDir,path.basename(target)+"."+Date.now()+".bak"); await copyFile(target,backup);
  await writeFile(target,proposal.after,"utf8");
  try { if(!(await test({root,target,backup}))) throw new Error("Testes falharam"); return {applied:true,backup,target}; }
  catch(error) { await copyFile(backup,target); return {applied:false,rolledBack:true,backup,error:error.message}; }
}
