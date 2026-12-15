import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=n=>JSON.parse(fs.readFileSync(n,'utf8'));
const html=fs.readFileSync('index.html','utf8');
for(const [i,m] of [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].entries()){
 if(!/\bsrc\s*=/.test(m[1])&&m[2].trim())new vm.Script(m[2],{filename:'inline-'+i+'.js'});
}
for(const f of fs.readdirSync('data').filter(n=>n.endsWith('.json')))read('data/'+f);
const b=read('data/aml-snit-reconciliation.json'),r=read('data/aml-pdm-parameter-rules.json'),c=read('data/aml-crus-designation-coverage.json'),m=read('data/aml-document-coverage-manifest.json');
assert.equal(new Set(b.candidates.map(p=>p.id)).size,b.candidates.length);
assert.equal(b.documentCrosswalk.totalWithCandidates,b.candidates.filter(p=>p.documentCandidates.length).length);
assert.equal(m.parameterCoverage.additionalRules,r.rules.length);
const ruleIds=new Set(r.rules.map(p=>p.municipio+'|'+p.id));
assert.equal(ruleIds.size,r.rules.length);
for(const p of b.candidates){assert.equal(p.documentReferenceCount,p.documentCandidates.length);assert.equal(new Set(p.documentCandidates.map(d=>d.url)).size,p.documentCandidates.length);for(const d of p.documentCandidates)assert.match(d.url,/^https?:\/\//);}
for(const mu of c.municipalities)for(const row of mu.rows)for(const id of row.newRuleMatches||[])assert(ruleIds.has(mu.municipio+'|'+id),'orphan rule '+mu.municipio+'|'+id);
const start=html.indexOf('const lpRulePalmela='),end=html.indexOf('\n  function render(){',start);
assert(start>=0&&end>start,'missing rule section');
class Node{constructor(t,k,v=''){this.tag=t;this.kind=k;this.textContent=String(v);this.children=[];this.style={};}append(...n){this.children.push(...n);}get lastChild(){return this.children.at(-1);}addEventListener(){}setAttribute(){}}
const env={amlNorm:v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),planYear:v=>{let d=new Date(v);return v&&!isNaN(d)?d:null},lpEl:(t,k,v)=>new Node(t,k,v),lpDetail:()=>new Node('details',''),amlLink:(n,t,u)=>n.append(new Node('a','',t+' '+u)),console};
vm.createContext(env);
vm.runInContext(html.slice(start,end)+'\nthis.testRule=lpRegulatoryBox;this.matchAdditional=lpAdditionalRuleMatches;this.additional=lpAdditionalMunicipalities;',env);
const inventoryStart=html.indexOf('// LP_INVENTORY_START'),inventoryEnd=html.indexOf('// LP_INVENTORY_END');
assert(inventoryStart>=0&&inventoryEnd>inventoryStart,'inventory source missing');
vm.runInContext(html.slice(inventoryStart,inventoryEnd)+'\nthis.inventoryRows=lpInventoryRows;this.inventoryFiles=lpInventoryFiles;this.inventoryExact=lpInventoryExact;',env);
const inventory=env.inventoryFiles.flatMap(p=>Array.from(env.inventoryRows(read('data/'+p),p)));
assert.equal(inventory.length,m.applicationIntegration.inventorySourceRows);
assert.equal(new Set(inventory.map(p=>p.id)).size,inventory.length);
for(const row of inventory){assert(row.municipio&&row.name&&row.type&&row.category);for(const l of row.links)assert.match(l.url,/^https?:\/\//);}
const example=inventory.find(p=>p.municipio==='seixal'&&p.permits.includes('8/88'));
assert(example,'known Seixal permit missing');
assert(env.inventoryExact(inventory,'seixal','30A82','8/88').some(x=>x.id===example.id));
assert(env.inventoryExact(inventory,'seixal','30A82','8/88').every(x=>x.municipio==='seixal'));
assert(!env.inventoryExact(inventory,'seixal','','').length);
assert(!env.inventoryExact(inventory,'seixal','','8/8').some(x=>x.id===example.id));
assert(!env.inventoryExact(inventory,'palmela','30A82','8/88').some(x=>x.id===example.id));
const reportStart=html.indexOf('// LP_REPORT_START'),reportEnd=html.indexOf('// LP_REPORT_PURE_END');assert(reportStart>=0&&reportEnd>reportStart);
vm.runInContext(html.slice(reportStart,reportEnd)+'\nthis.reportDecision=lpReportDecision;this.reportArithmetic=lpReportArithmetic;this.reportNextAction=lpReportNextAction;this.reportCompare=lpReportCompare;this.reportMetricRank=lpReportMetricRank;this.reportKind=lpReportKind;this.reportRiskAdvice=lpReportRiskAdvice;',env);
env.lpRegimeSensitive=d=>/loteament|alvar|execu|pormenor|urbaniza|uopg|augi/i.test(d.label);
const base={zones:[{p:{classe_2021:'Solo Urbano',categoria_2021:'Espaço Habitacional',designacao_no_plano:'H1'}}],missing:[],hits:[],complete:true,point:false,operation:'Construção nova'};
assert.match(env.reportDecision(base).status,/Potencial a verificar/);
assert.match(env.reportDecision({...base,zones:[],complete:false}).status,/não determinada/);
assert.match(env.reportDecision({...base,zones:[...base.zones,...base.zones]}).status,/não determinada/);
assert.match(env.reportDecision({...base,zones:[{p:{classe_2021:'Solo Rústico',categoria_2021:'Espaço Agrícola'}}]}).status,/restritivo/);
assert.match(env.reportDecision({...base,hits:[{planning:true,d:{label:'Unidade de execução'}}]}).status,/condicionado/);
assert.match(env.reportDecision({...base,missing:['REN']}).status,/condicionado/);
assert(env.reportDecision({...base,point:true}).reasons.some(x=>x.includes('Consulta pontual')));
assert.equal(env.reportArithmetic(1000,.6,40,'art. 1',true).construction,600);
assert.equal(env.reportArithmetic(1000,.6,40,'art. 1',true).footprint,400);
assert.equal(env.reportArithmetic(1000,.6,40,'',true),false);
assert.equal(env.reportArithmetic(1000,.6,40,'art. 1',false),false);
assert.equal(env.reportArithmetic(1000,.6,101,'art. 1',true),false);
assert.equal(env.reportArithmetic(null,null,null,'',false),null);
assert.match(env.reportNextAction({...base,point:true}),/limites reais/);
assert.match(env.reportNextAction({...base,hits:[{planning:true,d:{label:'Loteamento',scope:'lot'}}]}),/alvará/);
assert.match(env.reportNextAction({...base,hits:[{planning:false,d:{label:'REN'}}]}),/tipologia de REN/);
assert.equal(env.reportCompare(700,600).difference,-100);
assert.equal(env.reportCompare(500,600).fits,true);
assert.equal(env.reportCompare(500,null),null);
assert(env.reportMetricRank('Área de construção')<env.reportMetricRank('Estacionamento'));
assert.equal(env.reportKind({planning:true,d:{label:'ARU — delimitação municipal'}}),'context');
assert.equal(env.reportKind({planning:true,d:{label:'PP em elaboração — não eficazes'}}),'procedure');
assert.equal(env.reportKind({planning:true,d:{label:'PP — suspensão parcial e medidas preventivas'}}),'restriction');
assert.equal(env.reportKind({planning:false,d:{id:'cad',label:'Cadastro predial'}}),'omit');
assert.equal(env.reportRiskAdvice({d:{label:'REN — delimitação municipal'}})[0],'REN');
assert.equal(env.reportRiskAdvice({d:{label:'Inundação fluvial — 100 anos'}})[0],'Inundação / risco costeiro');
assert.equal(env.reportRiskAdvice({d:{label:'Camada desconhecida'}}),null);

assert.match(env.reportDecision({...base,hits:[{planning:true,d:{label:'ARU — delimitação municipal'}}]}).status,/Potencial a verificar/);


const out=[];
for(const mu of c.municipalities){
 let matched=0,unmatched=[],context=0;
 for(const row of mu.rows){
  const p={municipio:mu.municipio,designacao_no_plano:row.designacao,categoria_2021:row.categoria,classe_2021:row.classe,data_pub_origem:row.dataPubOrigem};
  if(env.additional.has(mu.municipio)){const matches=env.matchAdditional(r,mu.municipio,[row.designacao,row.categoria],row.classe);assert.deepEqual(Array.from(matches,x=>x.id).sort(),[...(row.newRuleMatches||[])].sort(),mu.municipio+' '+row.designacao);if(matches.length===1){matched++;if(matches[0].coverageKind==='enquadramento_sem_indice')context++;}else unmatched.push({designation:row.designacao,category:row.categoria,date:row.dataPubOrigem});}
  else {let n=env.testRule(p,undefined);let flat=n?JSON.stringify(n):'';if(flat.includes('lp-rule-ref')){matched++;if(flat.includes('lp-rule-context'))context++;}else unmatched.push({designation:row.designacao,category:row.categoria,date:row.dataPubOrigem,reason:flat.includes('lp-rule-alert')?'alert only':'no rule'});}
 }
 out.push({municipio:mu.municipio,observed:mu.rows.length,matched,contextOnly:context,partial:!mu.completePages,unmatched});
}
console.log(JSON.stringify({status:'passed',plans:b.candidates.length,rules:r.rules.length,inventoryRecords:inventory.length,coverage:out},null,2));
