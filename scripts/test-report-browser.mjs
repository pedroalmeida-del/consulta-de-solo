import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const html=fs.readFileSync('index.html','utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i,a);return html.slice(i,j);};
const styles=[...html.matchAll(/<style[^>]*>[\s\S]*?<\/style>/gi)].map(x=>x[0]).join('\n');
const pure=slice('// LP_REPORT_START','// LP_REPORT_PURE_END');
const renderer=slice('function lpReportTable','function lpQuickStart')+slice('function lpQuickBase','function lpQuickRefresh');
for(const id of ['lp-report-dialog','lp-report-form','lp-report-close','lp-report-preview','lp-preview-close','lp-preview-edit','lp-preview-print','lp-pq-area','lp-pq-use','lp-pq-pdf','lp-pq-cad','lp-pq-draw']){const pos=html.indexOf('id="'+id+'"');assert(pos>=0&&pos<html.indexOf('<script src='),'DOM element must precede initialization: '+id);}
const fields=slice('function lpKey(k)','function lpFeature(pr,d)')+slice('function lpInventoryNormId(','function lpInventoryRows(');
const mock=String.raw`
const amlNorm=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const titleCase=s=>String(s||"").replace(/\b\w/g,x=>x.toUpperCase());
const lpEl=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=String(txt);return e;};
const amlLink=(parent,label,url)=>{const a=lpEl("a","",label+" ↗");a.href=url;parent.append(a);};
const lpRegimeSensitive=d=>/loteament|alvar|execu|pormenor|urbaniza|uopg|augi/i.test(d.label);
const lpAdditionalMunicipalities=new Set();
const lpLoadAdditionalRules=async()=>({municipalities:{},rules:[]});
const lpLegalVersion=p=>({m:p.municipio,date:"2026-01-01"});
const lpRuleMatch=()=>null;
const lpLoadLibrary=async()=>({records:[],sources:[]});
const loadSnitRecon=async()=>new Map();
const lpLoadInventory=async()=>({rows:[{municipio:"palmela",category:"Loteamentos / alvarás",process:"",permits:["5/2026"],links:[{label:"Planta de síntese (PDF)",url:"https://example.org/planta"},{label:"Aditamento",url:"https://example.org/aditamento"}]},{municipio:"palmela",category:"Loteamentos / alvarás",process:"",permits:["6/2026"],links:[{label:"Alvará",url:"https://example.org/errado"}]}],unavailable:[]});
const lpDocCategory=t=>t;
const lpDocName=amlNorm;
const lpDocNameEligible=n=>n.length>=5;
const lpDocZoneMatches=()=>false;
const amlDocs={palmela:[["Urbanismo — município","https://example.org/municipio"]]};
const lpMunicipalAudit={palmela:"Dados fictícios — teste de impressão."};
const amlSnit="https://example.org/snit";
function lpRegulatoryBox(){const root=lpEl("div");root.append(lpEl("p","lp-rule-ref","Artigo fictício para teste"));const g=lpEl("div","lp-metrics"),m=lpEl("div","lp-metric");m.append(lpEl("span","","Índice de construção"),lpEl("b","","0,60"));g.append(m);const duplicate=lpEl("div","lp-metric");duplicate.append(lpEl("span","","Área máxima de construção"),lpEl("b","","600 m²"));g.append(duplicate);root.append(g,lpEl("p","lp-note","Regra de teste; não é legislação real."));amlLink(root,"Regulamento de teste — artigo 1.º","https://example.org/pdm");amlLink(root,"Regulamento de referência","https://example.org/pdm");return root;}
`;
const fixture=String.raw`
(async()=>{
 try{
 const pr={nlote:"12",numalvara:"5/2026",areaedif:600,npisosma:2,altedifm:6.5,nfogosma:2,docalvara:"https://example.org/alvara"};
 const d={id:"testlot",label:"Lotes de alvará",scope:"lot",group:"Palmela"};
 const hit={d,features:[{properties:pr}],planning:true,area:1000,limited:false};
 const ctx={point:false,total:1000,center:[-8.9,38.5],municipalities:["palmela"],zones:[{p:{municipio:"palmela",classe_2021:"Solo Urbano",categoria_2021:"Espaço Habitacional",designacao_no_plano:"H1"},area:1000,versionUnique:true}],complete:true,covered:1000,overlap:0,missing:[],hits:[hit,{d:{id:"renv",label:"REN — área vetorial",group:"Condicionantes vetoriais DGT"},features:[],area:150,planning:false},{d:{id:"aru",label:"ARU",group:"Palmela"},features:[],area:1000,planning:true}],exactLot:{d,properties:pr},geometry:{type:"Polygon",coordinates:[[[-8.9,38.5],[-8.8997,38.5],[-8.8997,38.5003],[-8.9,38.5003],[-8.9,38.5]]]}};
 await lpBuildReport(ctx,{area:1000,existing:null,target:700,dwellings:2,calc:null,ref:"",use:"Habitação",operation:"Construção nova"});
 const root=document.getElementById("aml-print"),txt=root.textContent;
 function check(c,m){if(!c)throw Error(m);}
 check(txt.includes("Programa excede"),"comparação programa");
 check(txt.includes("100 m²"),"diferença programa");
 check(txt.includes("REN — área vetorial"),"condicionante");
 check(txt.includes("Enquadramento e procedimentos"),"separação ARU");
 check((txt.match(/Área máxima de construção/g)||[]).length===1,"duplicação de parâmetro");
 check(root.querySelector("svg path"),"geometria");
 check(root.querySelectorAll('a[href="https://example.org/alvara"]').length===1,"duplicação ligação");
 check(root.querySelector(".lp-r-capacity").textContent.includes("600"),"capacidade lote");
 check(root.querySelector(".lp-r-capacity").textContent.includes("Alvará n.º 5/2026"),"identidade do título junto da capacidade");
 check(txt.includes("Alvarás e loteamentos incidentes"),"secção própria do alvará");
 check(root.querySelector('a[href="https://example.org/pdm"]').closest(".lp-r-item"),"fonte PDM na classificação");
 check(root.querySelectorAll('a[href="https://example.org/pdm"]').length===1,"não repetir URL do regulamento na mesma secção");
 check(root.querySelector('a[href="https://example.org/alvara"]').closest(".lp-r-item"),"título na secção do instrumento");
 check(root.querySelector('a[href="https://example.org/planta"]'),"planta do inventário coincidente");
 check(root.querySelector('a[href="https://example.org/aditamento"]'),"aditamento do inventário coincidente");
 check(!root.querySelector('a[href="https://example.org/errado"]'),"excluir referência não coincidente");
 check(!txt.includes("Documentação a obter junto do município:"),"não assinalar como ausente um documento referenciado");
 const saved=root.innerHTML;
 const point={...ctx,point:true,total:null,geometry:undefined,exactLot:null,pointLot:{d,properties:pr},zones:ctx.zones.map(z=>({...z,area:null})),pending:2,missing:["Fonte de teste pendente"],hits:ctx.hits.map(h=>({...h,area:undefined}))};
 await lpBuildReport(point,{area:1000,existing:null,target:700,dwellings:2,calc:null,ref:"",use:"Habitação",operation:"Construção nova"});
 check(root.querySelector(".lp-r-capacity").textContent.includes("contém o ponto"),"parâmetros lote no ponto");
 check(root.textContent.includes("Área indicada (não delimitada)"),"área manual");
 check(root.textContent.includes("Ficha gerada antes do fim da consulta"),"estado parcial");
 check(root.textContent.includes("Programa por testar"),"não equiparar lote ao prédio");
 check(!root.textContent.includes("99,9%"),"não inferir coincidência geométrica");
 check((root.textContent.match(/Área máxima de construção/g)||[]).length===1,"sem redundância no ponto");
 const permitOnly={...ctx,exactLot:null,hits:[{d:{id:"testperimeter",label:"Perímetro de loteamento",group:"Palmela"},features:[{properties:{numalvara:"8/2026"}}],planning:true,limited:false}]};
 await lpBuildReport(permitOnly,{area:1000,existing:null,target:700,dwellings:2,calc:null,ref:"",use:"Habitação",operation:"Construção nova"});
 check(root.textContent.includes("não foi identificado um lote individual inequívoco"),"perímetro não comprova parâmetros do lote");
 check(root.textContent.includes("Documentação a obter junto do município: alvará; planta de síntese / quadro do lote; aditamentos"),"documentos ausentes explícitos");
 check(!root.querySelector('a[href="https://example.org/alvara"]'),"não reutilizar o título de outra seleção");
 const pSet={municipio:"setubal",classe_2021:"Solo Urbano",categoria_2021:"Espaço Habitacional",designacao_no_plano:"Solo Urbano - Espaços Habitacionais Consolidados — Tipo I"};
 const setCtx={...ctx,total:1699.03,municipalities:["setubal"],exactLot:null,hits:[],zones:[{p:pSet,area:1699.03,versionUnique:true}],covered:1699.03};
 const rule=lpReportSetubalContext(pSet,1699.03);check(rule.index===.5&&Math.abs(rule.construction-849.515)<.00001,"art. 123 n.º 9");
 check(lpReportSetubalContext({...pSet,designacao_no_plano:"Espaços Habitacionais Consolidados — Tipo II"},1000).construction===1500,"Tipo II");
 await lpBuildReport(setCtx,{area:1699.03,existing:null,target:null,dwellings:null,calc:null,ref:"",use:"Habitação",operation:"Construção nova"});
 check(root.textContent.includes("849,52")&&root.textContent.includes("apenas se"),"cenário condicional não é direito de construção");
 check(root.textContent.includes("não equivale à implantação"),"impermeabilização distinta da implantação");
 const png="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aVx0AAAAASUVORK5CYII=";
 const map=await lpReportLocationMap(setCtx,async()=>png);
 check(map.querySelectorAll("svg image").length>0&&map.querySelector("svg path"),"mapa de localização com geometria e tiles");
 check(map.textContent.includes("OpenStreetMap contributors"),"atribuição cartográfica");
 const fallback=await lpReportLocationMap(setCtx,async()=>{throw Error("tile indisponível");});
 check(fallback.textContent.includes("Cartografia de fundo indisponível"),"falha de cartografia explícita");
 root.innerHTML=saved;

 document.body.dataset.test="passed";
 }catch(e){document.body.dataset.test="failed";document.body.dataset.error=String(e.stack||e);}
})();
`;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'laplace-report-'));
const input=path.join(temp,'fixture.html');
fs.writeFileSync(input,'<!doctype html><html lang="pt"><head><meta charset="utf-8">'+styles+'</head><body><div class="sheet" id="aml-print"></div><script>'+mock+fields+pure+renderer+fixture+'</script></body></html>');
const chrome=process.env.CHROME_BIN||'google-chrome',flags=['--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--virtual-time-budget=5000'];
const url=pathToFileURL(input).href;
const output=execFileSync(chrome,[...flags,'--dump-dom',url],{encoding:'utf8',timeout:60000,maxBuffer:8*1024*1024});
assert(output.includes('data-test="passed"'),output.match(/<body[^>]*>/)?.[0]||'render failed');
const dest=path.resolve('test-output');fs.mkdirSync(dest,{recursive:true});
const pdf=path.join(dest,'ficha-exemplo-ficticio.pdf');
execFileSync(chrome,[...flags,'--no-pdf-header-footer','--print-to-pdf='+pdf,url],{timeout:60000});
assert(fs.statSync(pdf).size>5000,'PDF missing or empty');
try{const info=execFileSync('pdfinfo',[pdf],{encoding:'utf8'});console.log(info.split('\n').filter(l=>/^Pages:|^Page size:/.test(l)).join('\n'));const txt=execFileSync('pdftotext',[pdf,'-'],{encoding:'utf8'});assert(txt.includes('Capacidade construtiva'),"PDF não contém a secção principal");assert(txt.includes('REN'),"PDF não contém condicionante");}catch(e){if(e.code!=='ENOENT')throw e;console.log('Poppler indisponível; PDF criado pelo Chromium.');}
console.log('Browser smoke test passed; fictional parcel and PDF.');
