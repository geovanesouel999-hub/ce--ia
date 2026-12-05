const PERMISSIVE = new Set(["MIT","ISC","BSD-2-Clause","BSD-3-Clause","Apache-2.0","0BSD","Unlicense"]);
const COPYLEFT = new Set(["GPL-2.0-only","GPL-3.0-only","AGPL-3.0-only","LGPL-3.0-only"]);
export function validateLicense(identifier) {
  const id=String(identifier||"NOASSERTION").trim();
  if(PERMISSIVE.has(id)) return {identifier:id,status:"permissive",allowedForInternalReview:true,action:"Preserve avisos de copyright e licença."};
  if(COPYLEFT.has(id)) return {identifier:id,status:"copyleft",allowedForInternalReview:true,action:"Verifique obrigações de distribuição e disponibilização do fonte."};
  if(id==="NOASSERTION"||id==="UNLICENSED") return {identifier:id,status:"unknown",allowedForInternalReview:false,action:"Não copie nem redistribua até confirmar os direitos."};
  return {identifier:id,status:"review-required",allowedForInternalReview:false,action:"Revise o texto exato da licença e a procedência."};
}
