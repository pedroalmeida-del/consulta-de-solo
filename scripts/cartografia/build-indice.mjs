#!/usr/bin/env node
// Gera data/cartografia/indice.json a partir dos manifestos de cada conjunto.
// A app usa este índice para saber que camadas oficiais têm cópia própria em quadrículas.
// Uso: node scripts/cartografia/build-indice.mjs [--check]
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const base=path.join(root,"data/cartografia");
// Conjuntos em que a cópia corre em paralelo com o serviço oficial. Nos restantes a cópia é só reserva.
const corrida=new Set(["loures","seixal"]);
const indice={};
for(const conjunto of fs.readdirSync(base).sort()){
  const file=path.join(base,conjunto,"manifest.json");
  if(!fs.existsSync(file))continue;
  const manifest=JSON.parse(fs.readFileSync(file,"utf8"));
  // Conjuntos nacionais recortados à AML: fora do recorte a cópia não atesta ausência.
  const fontes=path.join(root,"scripts/cartografia","mirror_sources_"+conjunto.replaceAll("-","_")+".json");
  const area=fs.existsSync(fontes)?JSON.parse(fs.readFileSync(fontes,"utf8")).bbox:null;
  if(conjunto.startsWith("nacional-")&&!area)throw Error(`Conjunto nacional sem recorte declarado: ${conjunto}`);
  for(const [slug,m] of Object.entries(manifest)){
    const dados=m.dados||slug;
    if(!fs.existsSync(path.join(base,conjunto,dados,"index.json")))throw Error(`Sem quadrículas: ${conjunto}/${dados}`);
    if(!/^https:\/\//.test(m.fonte)||!/^\d{4}-\d{2}-\d{2}$/.test(m.recolhido))throw Error(`Manifesto inválido: ${conjunto}/${slug}`);
    if(indice[m.fonte])throw Error(`Fonte repetida: ${m.fonte}`);
    indice[m.fonte]={c:conjunto,s:dados,data:m.recolhido,ent:String(m.entidade||"").replace(/\s*\(.*$/,""),modo:corrida.has(conjunto)?"corrida":"reserva",...(area?{area}:{})};
  }
}
const text=JSON.stringify(indice,null,1)+"\n",out=path.join(base,"indice.json");
if(process.argv.includes("--check")){
  if(!fs.existsSync(out)||fs.readFileSync(out,"utf8")!==text){console.error("data/cartografia/indice.json desatualizado: executar node scripts/cartografia/build-indice.mjs");process.exit(1);}
  console.log("indice.json conforme:",Object.keys(indice).length,"camadas");
}else{fs.writeFileSync(out,text);console.log("indice.json:",Object.keys(indice).length,"camadas");}
