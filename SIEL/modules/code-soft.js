export function proposeRefactor(source, language="javascript") {
  if(typeof source!=="string") throw new TypeError("source deve ser texto");
  const suggestions=[];
  source.split(/\r?\n/).forEach((line,i)=>{
    if(line.length>120) suggestions.push({line:i+1,kind:"long-line",message:"Considere quebrar a linha sem alterar a lógica."});
    if(/\t/.test(line)) suggestions.push({line:i+1,kind:"tabs",message:"Padronize a indentação."});
    if(/\s+$/.test(line)) suggestions.push({line:i+1,kind:"trailing-whitespace",message:"Remova espaços finais."});
  });
  if(language==="javascript"&&/\beval\s*\(/.test(source)) suggestions.push({line:null,kind:"dynamic-evaluation",severity:"high",message:"Evite eval; prefira operações explícitas."});
  return {language,suggestions,changedSource:null,policy:"Somente sugestões; revisão humana necessária."};
}
