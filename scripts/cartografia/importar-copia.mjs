#!/usr/bin/env node
// Importa para data/cartografia as quadrículas «calc» das camadas que a app consulta por ArcGIS ou OGC API (com «mirror»).
// Origem: pasta produzida por scripts/cartografia/mirror_arcgis.py (um diretório por conjunto, com manifest.json).
// Só entram camadas cuja fonte coincide com uma camada da app. Camadas com o mesmo conteúdo (sha256) guardam-se uma vez.
// «Cópia pura»: --todas importa todas as camadas de todos os conjuntos da origem; --conjuntos a,b importa todas as camadas só desses conjuntos
// (camadas que a app ainda não consulta por serviço). Nos restantes conjuntos só entram camadas que a app usa.
// Nunca apaga: o que já está publicado e não vem na origem (conjuntos, camadas, quadrículas) fica como está.
// Uso: node scripts/cartografia/importar-copia.mjs <pasta-de-origem> [--todas | --conjuntos=a,b]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {fileURLToPath} from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const args=process.argv.slice(2),origem=args.find(a=>!a.startsWith("--"));
const todas=args.includes("--todas"),puros=new Set((args.find(a=>a.startsWith("--conjuntos="))||"").slice(12).split(",").filter(Boolean));
if(!origem||!fs.existsSync(origem)){console.error("Indicar a pasta de origem das cópias.");process.exit(2);}
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
function appArcSources(html){
  const start=html.indexOf("\n const layers=["),end=html.indexOf("\n ];",start);
  let from=start;
  for(;;){const prev=html.lastIndexOf("\n",from-1),line=html.slice(prev+1,from);if(!/^ const \w+=["`]/.test(line))break;from=prev;}
  const context=vm.createContext({});
  vm.runInContext(html.slice(from,end+4)+";globalThis.out=layers;",context);
  const urls=new Set();
  for(const d of context.out){
    if(["arc","arcDiscover"].includes(d.type))for(const id of d.ids||[])urls.add(d.url+"/"+id);
    // OGC API com cópia (flag «mirror»): a chave é o URL da coleção, como no leitor da app.
    else if(d.type==="ogc"&&d.mirror)urls.add(d.url.replace(/\/items$/,""));
  }
  return urls;
}
const wanted=appArcSources(html),dest=path.join(root,"data/cartografia");
let copied=0,bytes=0;const erros=[];
for(const conjunto of fs.readdirSync(origem).sort()){
  const file=path.join(origem,conjunto,"manifest.json");
  if(!fs.existsSync(file))continue;
  // Recolha com falhas: o conjunto mantém a versão publicada por inteiro.
  const pura=todas||puros.has(conjunto);
  // Em «cópia pura» só as camadas listadas em FALHAS.json ficam de fora; as restantes (e as já publicadas) não são afetadas.
  const falhadas=new Set();
  if(fs.existsSync(path.join(origem,conjunto,"FALHAS.json"))){
    const f=JSON.parse(fs.readFileSync(path.join(origem,conjunto,"FALHAS.json"),"utf8"));
    if(!pura||!f||typeof f!=="object"||Array.isArray(f)||!Object.keys(f).length){console.warn(`Mantida a versão anterior: ${conjunto} tem falhas de recolha`);continue;}
    for(const k of Object.keys(f)){falhadas.add(k);console.warn(`Não importada: ${conjunto}/${k} falhou na recolha`);}
  }
  const manifest=JSON.parse(fs.readFileSync(file,"utf8")),out={},bySha=new Map(),writes=[],dir=path.join(dest,conjunto);
  const publicado=fs.existsSync(path.join(dir,"manifest.json"))?JSON.parse(fs.readFileSync(path.join(dir,"manifest.json"),"utf8")):{};
  let falha="";
  // 1.ª fase: validar todas as camadas do conjunto sem escrever nada no destino.
  for(const [slug,m] of Object.entries(manifest)){
    if(falhadas.has(slug)||!pura&&!wanted.has(m.fonte))continue;
    const indexFile=path.join(origem,conjunto,slug,"index.json");
    if(!m.sha256)continue;
    if(!fs.existsSync(indexFile)){falha=`${conjunto}/${slug} sem quadrículas novas`;break;}
    const {n_tiles,indice,mirror,...entry}=m;
    if(bySha.has(m.sha256)){out[slug]={...entry,dados:bySha.get(m.sha256)};continue;}
    const index=JSON.parse(fs.readFileSync(indexFile,"utf8"));
    // Uma cópia que não tenha todos os elementos da fonte (por exemplo, registos sem geometria) não pode atestar ausência.
    let tiles;
    try{tiles=index.calc.map(key=>[key,fs.readFileSync(path.join(origem,conjunto,slug,"calc",key+".geojson"))]);}catch(e){falha=`${conjunto}/${slug} com quadrículas em falta`;break;}
    const fids=new Set();
    for(const [,text] of tiles)for(const f of JSON.parse(text).features)fids.add(f.properties._fid);
    if(fids.size!==m.elementos){
      // Camada já publicada que muda de contagem é falha: não se apaga a cópia publicada.
      if(publicado[slug]){falha=`${conjunto}/${slug} publicada tem ${publicado[slug].elementos} elementos e a recolha nova ${fids.size} de ${m.elementos}`;break;}
      console.warn(`${pura?"Não importada":"Fica só no oficial"}: ${conjunto}/${slug} tem ${fids.size} de ${m.elementos} elementos na cópia`);continue;
    }
    bySha.set(m.sha256,slug);
    writes.push({slug,index,tiles});out[slug]={...entry,dados:slug};
  }
  if(falha){console.error(`ERRO, mantida a versão anterior: ${falha}`);erros.push(falha);continue;}
  if(!Object.keys(out).length)continue;
  // Uma camada publicada que partilha quadrículas (dados) com outra que vai mudar não pode ficar com dados diferentes dos seus.
  for(const {slug} of writes){
    const sha=out[slug].sha256,dependente=Object.entries(publicado).find(([k,p])=>!out[k]&&p.dados===slug&&p.sha256!==sha);
    if(dependente){falha=`${conjunto}/${slug} é partilhada pela camada publicada ${dependente[0]}, que não vem na origem`;break;}
  }
  if(falha){console.error(`ERRO, mantida a versão anterior: ${falha}`);erros.push(falha);continue;}
  // 2.ª fase: escrever.
  for(const {slug,index,tiles} of writes){
    const target=path.join(dir,slug);
    fs.rmSync(target,{recursive:true,force:true});fs.mkdirSync(path.join(target,"calc"),{recursive:true});
    for(const [key,text] of tiles){fs.writeFileSync(path.join(target,"calc",key+".geojson"),text);bytes+=text.length;}
    fs.writeFileSync(path.join(target,"index.json"),JSON.stringify({tile_graus:index.tile_graus,niveis:index.niveis,calc:index.calc}));
    copied++;
  }
  // Nunca se apaga nada: as camadas publicadas que não vêm na origem mantêm-se no manifesto e em disco.
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,"manifest.json"),JSON.stringify({...publicado,...out},null,1)+"\n");
}
console.log("Camadas copiadas:",copied,"·",(bytes/1e6).toFixed(1),"MB");
if(erros.length){console.error(`Importação com ${erros.length} conjunto(s) mantido(s) na versão anterior.`);process.exit(1);}
