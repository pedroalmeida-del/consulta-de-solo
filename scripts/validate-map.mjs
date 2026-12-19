import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=n=>JSON.parse(fs.readFileSync(n,'utf8'));
const html=fs.readFileSync('index.html','utf8');
for(const [i,m] of [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].entries()){
 if(!/\bsrc\s*=/.test(m[1])&&m[2].trim())new vm.Script(m[2],{filename:'inline-'+i+'.js'});
}
{
  const c=vm.createContext({lpAreaLabel:String,lpMissingLots:()=>false});
  vm.runInContext(html.slice(html.indexOf('function lpLotOverlap('),html.indexOf('function lpAreaDecision(')),c);
  const feature={area:600,properties:{n_lote:'41'}};
  const check=(total,area,x={})=>c.lpLotExtent({lotOverlap:c.lpLotOverlap({area:f=>f.area},
    new Map([['lot',{d:{scope:'lot',id:'plotes'},features:[feature],g:{area},...x}]]),total)});
  assert.match(check(300,300),/50% do lote/);
  assert.match(check(800,600),/75% do terreno/);
  assert.match(check(500,300),/50% do lote e 60% do terreno/);
  for(const x of [{limited:true},{unreadable:true},{features:[feature,feature]},{d:{scope:'lot',id:'pcanlotes'}}])
    assert.equal(check(500,300,x),'');
  for(const area of [0,.001,599.5,600])assert.equal(check(600,area),'');
}
for(const f of fs.readdirSync('data').filter(n=>n.endsWith('.json')))read('data/'+f);
const b=read('data/aml-snit-reconciliation.json'),r=read('data/aml-pdm-parameter-rules.json'),c=read('data/aml-crus-designation-coverage.json'),m=read('data/aml-document-coverage-manifest.json');
assert.equal(new Set(b.candidates.map(p=>p.id)).size,b.candidates.length);
// Envolvente declarada: só regras sem cálculo automático, com fundamento no artigo da própria regra.
{const flagged=r.rules.filter(x=>x&&x.envolvente);assert.equal(flagged.length,14);
 for(const x of flagged){assert.equal(x.automaticCapacity,false,x.id);assert.match(x.envolvente.basis,/^Art\. \d+\.º/u);assert(x.article.includes(x.envolvente.basis.match(/\d+\.º/u)[0])||/–/u.test(x.article),x.id);
  if('maxFloors' in x.envolvente)assert(Number.isInteger(x.envolvente.maxFloors)&&x.envolvente.maxFloors>0);}}
// Cenário pela regra: só valores conferidos regra a regra, que também constam do que a ficha mostra.
{const withScenario=r.rules.filter(x=>x&&x.cenario);assert.equal(withScenario.length,66);
 for(const x of withScenario){const c=x.cenario,shown=x.metrics.map(m=>m.join(' ')).join(' · '),has=n=>shown.includes(String(n).replace('.',','));
  assert.equal(x.automaticCapacity,false,x.id);assert.match(c.basis,/^Art\. \d+\.º/u,x.id);assert.equal(typeof c.loteamento,'boolean',x.id);
  // Sem índice, ocupação nem teto, só a regra que remete a altura para a envolvente (pisos pelo LiDAR, assumidos), com a implantação simulada; a remissão tem de constar da regra.
  // A impermeabilização nunca é implantação (números falsos de Setúbal, 19/12/2026).
  assert(!('implPelaImpermeabilizacao' in c),x.id+' impermeabilização como implantação');
  const envOnly=!!c.pisosPelaEnvolvente&&!!c.implantacaoLivre&&(!!x.envolvente||/dominante|média|modal/iu.test(shown+' '+x.conditions));
  assert(c.indice||c.ocupacao||c.areaMax||envOnly,x.id);if('volumetrico' in c)assert(c.volumetrico>0&&has(c.volumetrico+' m³/m²'),x.id+' volume fora das métricas');if('impermeabilizacao' in c)assert(c.impermeabilizacao>0&&c.impermeabilizacao<=1&&has(c.impermeabilizacao.toFixed(2)),x.id+' impermeabilização');if(c.recomendacao)assert(/recomend/iu.test(shown+' '+x.scope),x.id+' recomendação');if('areaMax' in c)assert(c.areaMax>=30&&has(c.areaMax),x.id+' teto');
  if(c.indice){assert(c.indice[1]>0&&c.indice[1]<=5,x.id);assert(has(c.indice[1])||has(c.indice[1].toFixed(2))||has(c.indice[1].toFixed(1)),x.id+' índice fora das métricas');}
  if('ocupacao' in c)assert(c.ocupacao>0&&c.ocupacao<=1&&(has(Math.round(c.ocupacao*100)+'%')||has(c.ocupacao)||has(c.ocupacao.toFixed(2))),x.id+' ocupação');
  if('pisos' in c)assert(Number.isInteger(c.pisos)&&has(c.pisos),x.id+' pisos');
  if('densidade' in c)assert(c.densidade>0&&has(c.densidade),x.id+' densidade');
  assert(Array.isArray(c.usos)&&c.usos.length&&c.usos.every(u=>['habitacao','comercio / servicos','industria / logistica','turismo','outro / a definir'].includes(u)),x.id+' usos');
  if('base' in c)assert(['bruta','lote','categoria'].includes(c.base),x.id);}}
// Cenários por nível do núcleo (Mafra): as mesmas exigências mínimas de cada cenário.
for(const x of r.rules.filter(x=>x&&x.cenarioPorNivel))for(const [lv,c] of Object.entries(x.cenarioPorNivel)){assert.equal(x.automaticCapacity,false,x.id);assert.match(c.basis,/^Art\. \d+\.º/u,x.id+' '+lv);assert.equal(typeof c.loteamento,'boolean',x.id+' '+lv);
 assert(c.indice||c.ocupacao||c.areaMax||c.pisosPelaEnvolvente&&c.implantacaoLivre&&c.alturaMax>0,x.id+' '+lv);assert(Array.isArray(c.usos)&&c.usos.length,x.id+' '+lv+' usos');if(c.indice)assert(c.indice[1]>0&&c.indice[1]<=5,x.id+' '+lv);}
const {records:sheets,instrumentIndex}=read('data/aml-plan-catalog.json');
assert.equal(instrumentIndex.source,'https://snit-sgt.dgterritorio.gov.pt/api/Instrument/GetInstrumentsAsync');
assert.equal(new Set(instrumentIndex.regionsMunicipalitiesSelected).size,18);
assert.equal(new Set(sheets.map(rec=>rec.id)).size,sheets.length);
for(const {id,endpoint,sheet,code,version,type,instrumentBbox} of sheets){
  assert(b.candidates.some(plan=>plan.id===id&&plan.type===type&&plan.code===code&&plan.version===version),id);
  assert(/^https:\/\/servicos\.dgterritorio\.pt\/sdisnitwms(pp6|pu7)_\d+_\d+_\d+\/wmservice\.aspx$/i.test(endpoint));
  assert(endpoint.includes('_'+code+'_'+version+'/'));
  const [w,s,e,n]=sheet.bbox;
  assert(instrumentBbox.length===4&&instrumentBbox.every(Number.isFinite),id);
  const [west,south,east,north]=instrumentBbox;
  assert(west<east&&south<north&&west>=w-.0001&&east<=e+.0001&&south>=s-.0001&&north<=n+.0001,id);
  assert(-10<w&&w<e&&e<-8&&37.8<s&&s<n&&n<39.4);
  assert(/^[a-f0-9]{64}$/.test(sheet.sha256));
  assert(sheet.layers.some(([key])=>key==='Limite_do_IGT'));
  assert(sheet.layers.every(([key,title])=>key&&title&&!/[<>]/.test(key+title)));
}
assert.equal(b.documentCrosswalk.totalWithCandidates,b.candidates.filter(p=>p.documentCandidates.length).length);
assert.equal(m.parameterCoverage.additionalRules,r.rules.length);
const ruleIds=new Set(r.rules.map(p=>p.municipio+'|'+p.id));
assert.equal(ruleIds.size,r.rules.length);
for(const p of b.candidates){assert.equal(p.documentReferenceCount,p.documentCandidates.length);assert.equal(new Set(p.documentCandidates.map(d=>d.url)).size,p.documentCandidates.length);for(const d of p.documentCandidates)assert.match(d.url,/^https?:\/\//);}
for(const mu of c.municipalities)for(const row of mu.rows)for(const id of row.newRuleMatches||[])assert(ruleIds.has(mu.municipio+'|'+id),'orphan rule '+mu.municipio+'|'+id);
const start=html.indexOf('const lpRulePalmela='),end=html.indexOf('\n  function render(){',start);
assert(start>=0&&end>start,'missing rule section');
class Node{constructor(t,k,v=''){this.tag=t;this.kind=k;this.textContent=String(v);this.children=[];this.style={};this.dataset={};}append(...n){this.children.push(...n);}get lastChild(){return this.children.at(-1);}addEventListener(){}setAttribute(){}}
const env={URL,URLSearchParams,amlNorm:v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),planYear:v=>{let d=new Date(v);return v&&!isNaN(d)?d:null},lpEl:(t,k,v)=>new Node(t,k,v),lpDetail:()=>new Node('details',''),amlLink:(n,t,u)=>n.append(new Node('a','',t+' '+u)),console};
vm.createContext(env);
vm.runInContext(html.match(/function lpRevokedPlan\(m,title\)\{[^\n]+/)[0],env);
for(const label of ["Espargal","Moinho das Antas"]){
 assert(env.lpRevokedPlan("Oeiras","Plano de Pormenor do "+label));
 assert(!env.lpRevokedPlan("Oeiras","Unidade de Execução do "+label));
 assert(!env.lpRevokedPlan("Oeiras","UE "+label));
}
for(const title of ['Parque Oriente','Plano de Pormenor da Artilharia Um'])assert(env.lpRevokedPlan('Lisboa',title));
for(const title of ['Marginal da Moita','Frente Nascente do Largo Conde Ferreira','Quinta da Fonte da Prata Sul']){
  assert(env.lpRevokedPlan('Moita','Plano de Pormenor da '+title));
  assert(!env.lpRevokedPlan('Moita','UE '+title));
}
assert(!env.lpRevokedPlan('Moita','PP Quinta da Fonte da Prata Norte'));
{
  const plans=read('data/aml-document-library-supplement.json').records.filter(r=>r.municipio==='lisboa');
  const acts=[...plans,...b.candidates.filter(c=>c.municipio==='Lisboa').flatMap(c=>c.documentCandidates)]
    .filter(r=>r.published==='2022-04-14'&&/Declaração \(extrato\) n.º \d+\/2022/.test(r.title));
  const index=new Map(acts.map(r=>[Number(r.title.match(/(\d+)\/2022/)[1]),r]));
  assert.equal(acts.length,21);
  const match=vm.runInContext('('+html.slice(html.indexOf('function lpDocZoneMatches('),html.indexOf('function lpPlanDocsForHit('))+')',env);
  const linked=[...plans,...b.candidates.filter(c=>c.municipio==='Lisboa').flatMap(c=>c.documentCandidates).filter(r=>r.mapMatch?.layer==='lpu')].filter(r=>r.mapMatch?.act);
  assert.deepEqual(linked.map(p=>p.mapMatch.code).sort(),['009','009','143','148','163','180','187','190']);
  for(const r of linked){
    const {layer,code,name,act}=r.mapMatch;
    const pr={COD_SIG:code,NOME:name,ESTADO:'Eficaz',PUBLICACAO:'Aviso n.º '+act};
    assert(match(r,[],{id:layer},pr));
    for(const change of [{PUBLICACAO:''},{PUBLICACAO:'9'+act},{NOME:'Outro'},{COD_SIG:'000'},{ESTADO:'Em elaboração'}])
      assert(!match(r,[],{id:layer},{...pr,...change}));
    if(r.municipalReference){
      assert.match(r.alternativeSha256,/^[a-f0-9]{64}$/);
      assert(r.alternativeUrl.includes('#page='));
      if(r.noticeUrl)assert(plans.some(x=>x.url===r.noticeUrl&&x.mapMatch?.code===code&&x.legalStatus==='publicacao_confirmada'));
    }
    if(code==='143'){
      const reported={...pr,PUBLICACAO:'Aviso nº 126327/2021',DATAPUBLICACAO:'07-07-2021'};
      assert(match(r,[],{id:layer},reported));
      for(const change of [{DATAPUBLICACAO:''},{PUBLICACAO:'126328/2021'},{NOME:'Aterro da Boavista Poente'},{COD_SIG:'014'}])
        assert(!match(r,[],{id:layer},{...reported,...change}));
    }
  }
  for(let n=46;n<=66;n++){
    const r=index.get(n);
    if([54,55].includes(n)){assert.equal(r.legalStatus,'historico_procedimento');assert(!r.mapMatch);continue;}
    const {layer,code,name}=r.mapMatch;
    const pr={COD_SIG:code,NOME:name,ESTADO:'Eficaz'};
    assert(match(r,[],{id:layer},pr));
    assert(!match(r,[],{id:layer},{...pr,ESTADO:'Em elaboração'}));
    assert(!match(r,[],{id:layer},{...pr,COD_SIG:'000'}));
    assert(!match(r,[],{id:layer==='lpp'?'lpu':'lpp'},pr));
  }
}
const oeiras=read('data/aml-document-library.json').records.filter(x=>x.municipio==='oeiras'&&x.alternativeUrl);
assert.equal(oeiras.length,25);
for(const row of oeiras){
 const url=new URL(row.alternativeUrl);
 assert.equal(url.protocol,'https:');
 assert(['snit-mais.dgterritorio.gov.pt','snit-sgt.dgterritorio.gov.pt','diariodarepublica.pt','files.diariodarepublica.pt'].includes(url.hostname));
 if(row.url.includes('aviso11092_2013'))assert.equal(row.zone,'Quinta da Fonte, Carnaxide');
}
assert(!b.candidates.find(x=>x.municipio==='Oeiras'&&x.code==='824').documentCandidates.some(x=>x.url.includes('11092')));
// Exercise the date code shipped to the browser, including Portuguese daylight saving time.
vm.runInContext(html.slice(html.indexOf('function planYear('),html.indexOf('function fmtDate(')),env);
for(const date of ['2026-08-10','2026-08-10T00:00:00','2026-08-10T00:00:00+01:00']){
 assert.equal(env.planYear(date).toISOString().slice(0,10),'2026-08-10');
}
for(const date of [null,'','2026-02-29','2026-15-05','2026-09-31','2026-12-01T90:00'])assert.equal(env.planYear(date),null);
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
const fields=html.slice(html.indexOf('function lpKey(k)'),html.indexOf('function lpFeature(pr,d)'));
vm.runInContext(fields,env);
const reportStart=html.indexOf('// LP_REPORT_START'),reportEnd=html.indexOf('// LP_REPORT_PURE_END');assert(reportStart>=0&&reportEnd>reportStart);
vm.runInContext(html.slice(reportStart,reportEnd)+'\nthis.reportDecision=lpReportDecision;this.prohibition=lpProhibition;this.reportArithmetic=lpReportArithmetic;this.reportNextAction=lpReportNextAction;this.reportCompare=lpReportCompare;this.reportMetricRank=lpReportMetricRank;this.reportKind=lpReportKind;this.reportRiskAdvice=lpReportRiskAdvice;this.interpretRule=lpInterpretRule;this.contextScenario=lpContextScenario;this.surroundingBuildings=lpSurroundingBuildings;this.interpretGate=lpInterpretGate;this.reportZoneLabel=lpReportZoneLabel;this.setubalOperation=lpSetubalOperationScenario;this.permitPlanWarning=lpPermitPlanWarning;this.permitPlanVersion=lpPermitPlanVersion;this.hierarchy=lpHierarchy;this.planAnswer=lpPlanAnswer;this.dedupPlans=lpDedupPlans;this.planRules=lpPlanRules;this.planRuleRows=lpPlanRuleRows;this.planRuleNote=lpPlanRuleNote;this.ruleTheoryGate=lpRuleTheoryGate;this.parecer=lpParecer;this.coverage=lpCoverage;this.coverageLines=lpCoverageLines;this.zoneList=lpZoneList;this.planEdge=lpPlanEdge;this.planBare=lpPlanBare;this.meeting=lpMeeting;this.meetingLine=lpMeetingLine;this.meetingDocs=lpMeetingDocList;this.capacityReason=lpCapacityReason;this.caveatNote=lpCaveatNote;',env);
vm.runInContext(html.match(/function lpRegimeSensitive\(d\)[^\n]*/)[0],env);
vm.runInContext(html.match(/const lpAmlMunis=new Set\([^\n]*/)[0],env);
const base={zones:[{p:{classe_2021:'Solo Urbano',categoria_2021:'Espaço Habitacional',designacao_no_plano:'H1'}}],missing:[],hits:[],complete:true,point:false,operation:'Construção nova'};
// Três estados das condicionantes: a lista do que não se consulta sai das próprias camadas.
{vm.runInContext(html.match(/function titleCase\(s\)\{[\s\S]*?\n  \}/)[0],env);vm.runInContext(html.slice(html.indexOf('function lpNearEdge('),html.indexOf('// Ponto: aplica a qualificação de 2026.')),env);
const defs=[{id:'renv',group:'Condicionantes vetoriais DGT',label:'REN — área vetorial',type:'ogc'},{id:'ren',group:'Condicionantes nacionais',label:'REN',type:'wms'},{id:'patrimonio',group:'Condicionantes nacionais',label:'Imóveis classificados — património',type:'wms'},{id:'elec',group:'Infraestruturas e servidões',label:'Rede elétrica — traçado',type:'ogc',visualOnly:true},{id:'orto',group:'Cadastro e cartografia',label:'Ortofotografia',base:true},{id:'loPat',group:'Loures',label:'Zonas de proteção de imóveis classificados',manualOnly:true},{id:'pzep',group:'Palmela',label:'Zonas especiais de proteção',type:'arcImage'},{id:'pzprot',group:'Palmela',label:'Zonas especiais de proteção',type:'arc'},{id:'pimplant',group:'Palmela',label:'Implantação de alvará',manualOnly:true,scope:'lot'},{id:'aruSnit',group:'Instrumentos nacionais',label:'ARU / ORU — SNIT (visualização)',type:'wms'},{id:'oepp',group:'Oeiras',label:'Planos de pormenor (PP) — dados municipais',manualOnly:true},
 ...['flood20','flood100f','flood100c','flood1000'].map(id=>({id,group:'Condicionantes APA',label:'Inundação '+id,type:'arc'})),{id:'augiDgt',group:'Instrumentos nacionais',label:'AUGI — levantamento DGT 2024',type:'arc'},{id:'snitpp',group:'Instrumentos nacionais',label:'Planos de pormenor em vigor (SNIT)'},{id:'snitpu',group:'Instrumentos nacionais',label:'Planos de urbanização em vigor (SNIT)'}];
const all=['renv','pzprot','flood20','flood100f','flood100c','flood1000','augiDgt','snitpp','snitpu'];
let v=env.coverage({municipalities:['palmela'],sourceIds:all,missing:[],hits:[]},defs);
assert.deepEqual([...v.unqueried],['Imóveis classificados','Rede elétrica']);assert.equal(v.noData.length,2);
assert.equal(env.coverageLines(v).length,2);assert.match(env.coverageLines(v)[1],/^Sem consulta automática · Imóveis classificados; Rede elétrica\./);
v=env.coverage({municipalities:['loures','oeiras'],sourceIds:all.filter(x=>x!=='renv'),missing:['Inundação flood20'],hits:[{d:{id:'augiDgt'}}]},defs);
assert(v.unqueried.includes('REN'));assert(v.unqueried.includes('Loures · Zonas de proteção de imóveis classificados'));assert(!v.unqueried.some(x=>/Planos de pormenor/.test(x)));assert.equal(v.noData.length,0);
assert.equal(env.coverage({municipalities:['palmela'],sourceIds:all,missing:[],hits:[],pending:2},defs).unqueried.length,0);
assert.equal(env.coverageLines({unqueried:[],noData:[]}).length,0);
// Plano em vigor sem regras lidas: a ficha diz o nome e dá a ligação ao diploma; nunca inventa regras.
{const pd={"732":{nome:"Plano X",diploma:"DR · 1998",diplomaUrl:"https://snit-mais.dgterritorio.gov.pt/x.pdf",vigencia:"incerto",nota:"O SNIT regista revisão."},"1":{nome:"Y",zonas:[{zona:"A"}]}},c={hits:[{d:{id:"snitpp"},features:[{properties:{idigt:732}},{properties:{idigt:1}}]}]};
const b=env.planBare(c,pd);assert.equal(b.length,1);assert.match(b[0].text,/^Plano X: plano em vigor segundo o SNIT\..*Vigência por confirmar na Câmara: O SNIT regista revisão\./);assert.equal(b[0].url,pd["732"].diplomaUrl);assert.equal(env.planBare(c,null).length,0);
assert.match(env.planRuleNote({versao:"v",auditado:false,vigencia:"suspensão parcial (a confirmar)",nota:"Parcelas P4 a P7 suspensas.",confianca:"baixa",confirmarArt199:true}),/Vigência por confirmar na Câmara: Parcelas P4 a P7 suspensas\..*confiança baixa.*art\. 199/);}
// «É preciso reunião na câmara?»: três níveis; pareceres de entidades vão para os documentos e não sobem o nível.
{const z=(extra={},area=1000)=>({area,versionUnique:true,p:{municipio:'PALMELA',classe_2021:'Solo Urbano',categoria_2021:'Espaço Habitacional',designacao_no_plano:'H1',...extra}});
const C=(o={})=>({zones:[z()],hits:[],missing:[],complete:true,point:false,total:1000,municipalities:['palmela'],...o}),M=o=>{const c=C(o);return env.meeting(c,env.reportDecision({...c,operation:'Construção nova'}));};
const h=(id,label,area,extra={})=>({d:{id,label,...extra},features:[{properties:{}}],area});
let m=M();assert.equal(m.level,'nao');assert.equal(m.reasons.length,0);assert.equal(m.docs.length,1);assert.match(env.meetingLine(m),/^Reunião na Câmara: Sem necessidade identificada\./);
m=M({hits:[h('aero','Servidões aeronáuticas',1000),h('zec','Rede Natura — ZEC',1000),h('elec','Rede elétrica de alta tensão — zona de servidão',50)]});assert.equal(m.level,'nao');assert.equal(m.docs.length,4);assert.match(env.meetingDocs(m).join(' '),/ANAC ou Força Aérea.*ICNF.*REN ou E-Redes/);
// Auditoria de 17/12/2026: fonte sem resposta nunca dá «não é preciso»; bloqueio por parecer muda o texto.
assert.match(m.text,/Faltam os pareceres/);
m=M({missing:['REN — área vetorial']});assert.equal(m.level,'confirmar');assert.match(env.meetingLine(m),/^Reunião na Câmara: Por confirmar\./);assert.match(m.reasons.join(' '),/Sem resposta completa: REN — área vetorial/);
m=M({hits:[{...h('aero','Servidões aeronáuticas',1000),limited:true}]});assert.equal(m.level,'confirmar');
// Critério v2 (PA, 18/12/2026): REN, RAN e cheias nunca sobem o nível; avisam e vão para os documentos.
m=M({missing:['REN — área vetorial'],hits:[h('renv','REN — área vetorial',700)]});assert.equal(m.level,'confirmar');assert.match(m.warnings.join(' '),/maior parte do solo edificável/);
m=M({zones:[z(),z({classe_2021:'Solo Rústico',categoria_2021:'Espaço Agrícola'})],hits:[h('renv','REN — área vetorial',300)]});assert.equal(m.level,'nao');
m=M({complete:false,zones:[z(),z({municipio:'SINTRA'})]});assert.equal(m.level,'recomendada');assert.match(m.questions[0],/Que câmara conduz/);assert.match(m.reasons[0],/dois concelhos/);assert.equal(M({complete:false}),null);
m=M({hits:[h('renv','REN — área vetorial',700)]});assert.equal(m.level,'nao');assert.equal(m.questions.length,0);assert.match(env.meetingDocs(m).join(' '),/CCDR LVT/);
m=M({hits:[h('renv','REN — área vetorial',200)]});assert.equal(m.level,'nao');assert.match(m.warnings.join(' '),/em parte do terreno/);
m=M({zones:[z({classe_2021:'Solo Rústico',categoria_2021:'Espaço Agrícola',designacao_no_plano:'Agrícola'})],hits:[h('renv','REN — área vetorial',1000)]});assert.equal(m.level,'nao');
m=M({hits:[h('mnal','Medidas preventivas — novo aeroporto',1000)]});assert.notEqual(m.level,'sim');assert.match(env.meetingDocs(m).join(' '),/ANAC/);
m=M({hits:[h('xmp','Medidas preventivas — PDM',1000)]});assert.equal(m.level,'sim');assert(m.questions.length>=1);
// REN em todo o solo edificável: a área livre é residual e o juízo municipal (centro histórico) não muda o resultado.
assert.equal(M({zones:[z({designacao_no_plano:'Espaço Central Histórico'})],hits:[h('renv','REN — área vetorial',1000)]}).level,'nao');
// Todo o Necessária/Recomendada traz pergunta.
for(const o of [{hits:[h('laugi','AUGI — delimitação municipal',1000)]},{zones:[z({designacao_no_plano:'Espaço Central Histórico'})]},{zones:[z({categoria_2021:'Espaço de Uso Especial',designacao_no_plano:'Espaço de equipamento'})]},{zones:[z(),z({municipio:'SETUBAL'})]}]){const x=M(o);assert(['sim','recomendada'].includes(x.level)&&x.questions.length>=1&&x.questions.length<=4);}
m=M({hits:[h('laugi','AUGI — delimitação municipal',1000)]});assert.equal(m.level,'sim');
m=M({hits:[h('suopg','UOPG',1000)]});assert.equal(m.level,'confirmar');assert.match(m.reasons.join(' '),/termos de referência/);
// Prova cega de 18/12/2026 (regras gerais): núcleo histórico e solo urbanizável recomendam a reunião; uma designação corrente não.
m=M({zones:[z({designacao_no_plano:'Espaço Central Histórico'})]});assert.equal(m.level,'recomendada');assert.match(m.reasons.join(' '),/centro histórico/);
m=M({zones:[z({classe_2021:'Solo Urbano (urbanizável – transitório)',designacao_no_plano:'Espaço habitacional urbanizável'})]});assert.equal(m.level,'confirmar');
assert.notEqual(M({zones:[z({categoria_2021:'Espaço Urbano',designacao_no_plano:'Área urbanizada mista habitacional e equipamento industrial'})]}).level,'sim','misto habitacional não é equipamento');
assert(!M({zones:[z({designacao_no_plano:'Espaço urbano e urbanizável — Espaço urbano — Área consolidada'})]}).reasons.some(x=>/urbanizável/.test(x)),'categoria-mãe «urbano e urbanizável» não é solo urbanizável');assert.match(m.reasons.join(' '),/urbanizável/);
// Prova cega (lote 2, regra geral): REN/RAN em metade do solo edificável retira o teto da regra; as camadas somam-se; cheias e exclusões não bloqueiam.
{const T={total:500,limite:'o índice',rows:[]},g=o=>env.ruleTheoryGate(C(o),1000,false,false,T);
assert.equal(g({hits:[h('renv','REN — área vetorial',1000)]}),null);assert.match(env.capacityReason(C({hits:[h('renv','REN — área vetorial',1000)]}),null),/REN ou RAN em 100 % do solo edificável: estes regimes interditam construir/);
assert.equal(g({hits:[h('renv','REN — área vetorial',300),h('ranv','RAN — área vetorial',300)]}),null);
assert.notEqual(g({hits:[h('renv','REN — área vetorial',300)]}),null);
assert.notEqual(g({hits:[h('cheia','Zonas inundáveis',1000)]}),null);
// Loures, arts. 171.º-173.º (lote de 18/12/2026): ZOEP/ZOEC-I/ZOEC-II suspendem o teto; o ARPSI (camada 602) não; zona menor que metade não suspende.
{const fl=(d,a,extra=[])=>({d:{id:'loflood',label:'Cheias e risco de inundação'},features:[{properties:{Designacao:d}},...extra],area:a});
assert.equal(g({hits:[fl('ZOEC-II',1000)]}),null);assert.match(env.capacityReason(C({hits:[fl('ZOEC-II',1000)]}),null),/cheias do PDM de Loures \(ZOEC-II\) em 100 % do solo edificável: o PDM de Loures não permite/);
assert.equal(g({hits:[fl('ZOEP',600)]}),null);{const mz=M({hits:[fl('ZOEC-II',600)]});assert.equal(mz.level,'recomendada');assert.match(mz.questions.join(' '),/art\. 173\.º/);assert.equal(M({hits:[fl('ZOEC-II',5)]}).level,'nao');assert.equal(M({hits:[fl('ZOEC-II',1000)]}).level,'recomendada');}assert.notEqual(g({hits:[fl('ZOEC-I',300)]}),null);assert.match(g({hits:[fl('ZOEC-I',300)]}).join(' '),/cheias do PDM de Loures \(ZOEC-I\): aí não se admitem/);assert.equal(g({hits:[fl('ZOEC - II',1000)]}),null,'grafia com espaços');
assert.notEqual(g({hits:[{d:{id:'loflood',label:'Cheias e risco de inundação'},features:[{properties:{perigo:'Alto - Muito Alto'}}],area:1000}]}),null,'ARPSI não suspende');
assert.notEqual(g({hits:[fl('ZOEC-II',1000,[{properties:{perigo:'Alto'}}])]}),null,'mistura sem geometria: área por confirmar, não suspende');}assert.notEqual(g({hits:[h('ari','Inundação — 20 anos (probabilidade elevada)',1000)]}),null);
assert.doesNotMatch(env.capacityReason(C({zones:[z({designacao_no_plano:'Espaço verde'},500),z({},500)],hits:[h('renv','REN — área vetorial',500)]}),null),/REN ou RAN em/);
assert.equal(g({point:true,total:null,hits:[h('renv','REN — área vetorial',null)]}),null);}
m=M({zones:[z({},600),z({designacao_no_plano:'H2'},400)]});assert.equal(m.level,'nao');
m=M({zones:[z({},990),z({designacao_no_plano:'H2'},10)]});assert.equal(m.level,'nao');
m=M({zones:[z({},600),z({municipio:'SETUBAL'},400)]});assert.equal(m.level,'recomendada');assert.match(m.reasons[0],/dois concelhos/);
// Auditoria final de 17/12/2026: sem carta vetorial da REN, terreno todo urbano fica «Por confirmar» com pedido do extrato; com solo rústico é «recomendada»; em espaço verde não conta.
m=M({municipalities:['alcochete'],zones:[z({municipio:'ALCOCHETE',dtcc:'1502'})]});assert.notEqual(m.level,'sim');assert.match(m.warnings.join(' '),/REN por confirmar/);assert.match(env.meetingDocs(m).join(' '),/REN: extrato/);
m=M({municipalities:['alcochete'],zones:[z({municipio:'ALCOCHETE',dtcc:'1502',classe_2021:'Solo Rústico',categoria_2021:'Espaço Agrícola',designacao_no_plano:'Espaço rural agrícola'})]});assert.equal(m.level,'confirmar');assert.match(m.reasons.join(' '),/REN.*por confirmar: o concelho não tem carta vetorial/);
m=M({municipalities:['alcochete'],zones:[z({municipio:'ALCOCHETE',dtcc:'1502',designacao_no_plano:'Espaço Verde de Recreio e Lazer'})]});assert.notEqual(m.level,'confirmar');assert(!m.reasons.some(x=>/REN/.test(x)));
// REN ou cheia medem-se sobre o solo edificável: verde não conta; área desconhecida pede localização e não dá «sim».
m=M({zones:[z({designacao_no_plano:'Espaço Verde'})],hits:[h('flood100f','Cheia 100 anos fluvial (APA)',900)]});assert.equal(m.level,'nao');
m=M({total:1000,zones:[z({},500),z({designacao_no_plano:'Espaço Verde'},500)],hits:[h('renv','REN — área vetorial',500)]});assert(!m.reasons.some(x=>/REN ou RAN/.test(x)));
m=M({total:1000,zones:[z({},500),z({designacao_no_plano:'Espaço Verde'},500)],hits:[h('renv','REN — área vetorial',800)]});assert.equal(m.level,'nao');assert.match(m.warnings.join(' '),/CCDR/);
m=M({hits:[h('renv','REN — área vetorial',undefined)]});assert.equal(m.level,'confirmar');assert.match(m.reasons.join(' '),/localize-a na planta/);
m=M({zones:[z({categoria_2021:'Espaço de Uso Especial',designacao_no_plano:'Espaço de equipamento'})]});assert.equal(m.level,'sim');
m=M({hits:[h('flood100f','Inundação fluvial — 100 anos',800)]});assert.equal(m.level,'nao');assert.match(env.meetingDocs(m).join(' '),/APA \(ARH\)/);
assert.equal(M({pending:2}),null);assert.equal(M({complete:false}),null);assert.equal(M({zones:[]}),null);
assert(M({hits:[h('renv','REN — área vetorial',700),h('laugi','AUGI — delimitação municipal',1000),h('mnal','Medidas preventivas — novo aeroporto',1000),h('flood100f','Inundação fluvial — 100 anos',800)]}).reasons.length<=3);}
// Terreno em duas classificações: a ficha diz quais e quanto mede cada uma.
const zl=env.zoneList({zones:[{area:599.4,p:{municipio:'AMADORA',classe_2021:'Solo Urbano',designacao_no_plano:'Espaço urbanizável'}},{area:1185,p:{municipio:'SINTRA',classe_2021:'Solo Rústico',designacao_no_plano:'Espaço verde'}}],overlap:498});
assert.match(zl,/^Amadora · Solo Urbano · Espaço urbanizável \(599 m²\); Sintra · Solo Rústico · Espaço verde \(1[\s. ]?185 m²\) · áreas sobrepostas na fonte$/);
assert.equal(env.zoneList({point:true,zones:[{area:1,p:{}},{area:2,p:{}}]}),'');
// Ponto a menos de 2 m do limite de um plano.
const sq={type:'Polygon',coordinates:[[[-9,38.7],[-8.999,38.7],[-8.999,38.701],[-9,38.701],[-9,38.7]]]},pf=[{geometry:sq,properties:{nome:'Plano de Pormenor X'}}];
assert.match(env.planEdge(pf,-9.00001,38.7005)[0],/menos de 2 m do limite de Plano de Pormenor X/);assert.equal(env.planEdge(pf,-9.0001,38.7005).length,0);assert.equal(env.planEdge(pf,-8.9995,38.7005).length,0);
assert.match(env.hierarchy({hits:[],planEdge:env.planEdge(pf,-8.99999,38.7005)}).notes[0],/menos de 2 m/);}
// Ordem de leitura entre medidas preventivas, alvará, PP, PU e PDM (auditoria jurídica de 17/12/2026).
{const hit=(id,label,extra={},features=[{properties:{}}])=>({d:{id,label,...extra},features});
const T=new Date('2026-12-17');
let r=env.hierarchy({hits:[hit('x','PP X — suspensão parcial e medidas preventivas')]},T);assert.equal(r.top,'mp');assert(r.suppressPdm);
r=env.hierarchy({hits:[hit('snSusp','PP Área Central do Cacém — suspensão parcial e medidas preventivas',{ended:'18/07/2026'})]},T);assert.equal(r.top,'pdm');assert.match(r.notes[0],/prazo inicial terminou em 18\/07\/2026/);
r=env.hierarchy({hits:[hit('mnal','Medidas preventivas — novo aeroporto'),hit('plot','Loteamentos com alvará',{scope:'lot'})]},T);assert.equal(r.top,'mp');assert.match(r.line,/também podem ficar sujeitas/);
r=env.hierarchy({hits:[hit('plot','Lotes com alvará',{scope:'lot'})]},T);assert.equal(r.top,'alvara');
r=env.hierarchy({lotOrigin:{matched:false},hits:[]},T);assert.equal(r.top,'alvara?');
r=env.hierarchy({hits:[hit('pcanue','PP Quinta do Canastra / Terrim — unidades de execução')]},T);assert.equal(r.top,'pp');
r=env.hierarchy({hits:[hit('lpu','PU indicados como eficazes pela Câmara'),hit('lpp','PP indicados como eficazes pela Câmara',{}, [{properties:{NOME:'Plano de Pormenor X'}}])]},T);assert.equal(r.top,'pp');assert.match(r.line,/Manda: Plano de Pormenor X/);assert.match(r.line,/plano de urbanização/);
r=env.hierarchy({hits:[hit('snppPrep','PP em elaboração — não eficazes')]},T);assert.equal(r.top,'pdm');assert.equal(r.notes.length,1);
r=env.hierarchy({hits:[hit('snitpu','Planos de urbanização em vigor (SNIT)',{planKind:'pu'},[{properties:{nome:'Plano de Urbanização do Alto do Lumiar',suspensao:'AVISO 16589/2012 · 2012-12-11'}}])]},T);assert.equal(r.top,'pu');assert.match(r.notes[0],/possivelmente caducada/);
r=env.hierarchy({hits:[hit('snitpp','Planos de pormenor em vigor (SNIT)',{planKind:'pp'},[{properties:{nome:'Plano de Pormenor da Quinta do Correio Mor',suspensao:'AVISO 26073/2026/2 · 2026-10-21'}}])]},T);assert.equal(r.top,'mp');
r=env.hierarchy({hits:[hit('renv','REN'),hit('pbacced','PP Bacelos — lotes propostos',{scope:'proposedLot'})]},T);assert.equal(r.top,'pdm');
assert.equal(env.planAnswer({municipalities:['moita'],sourceIds:['snitpp','snitpu'],missing:[],hits:[],point:true}),'Nenhum plano de pormenor ou de urbanização em vigor neste ponto (cópia do SNIT de 17/12/2026).');
assert.equal(env.planAnswer({municipalities:['moita'],sourceIds:['snitpp','snitpu'],missing:['Planos de pormenor em vigor (SNIT)'],hits:[]}),null);
assert.equal(env.planAnswer({municipalities:['moita'],sourceIds:['snitpp'],missing:[],hits:[]}),null);
assert.equal(env.dedupPlans([hit('snitpp','x',{planKind:'pp'}),hit('lpp','PP indicados como eficazes pela Câmara')]).length,1);
assert.equal(env.dedupPlans([hit('snitpp','x',{planKind:'pp'}),hit('lpu','PU indicados como eficazes pela Câmara')]).length,2);
 {const pd=JSON.parse(fs.readFileSync('data/aml-planos-parametros.json','utf8')).planos,ids=new Set(['pp','pu'].flatMap(k=>JSON.parse(fs.readFileSync('data/aml-'+k+'-limites.geojson','utf8')).features.map(f=>String(f.properties.idigt))));
  assert.equal(ids.size,165);assert.equal(Object.keys(pd).length,165);for(const id of Object.keys(pd))assert(ids.has(id),'plano sem limite: '+id);for(const id of ids)assert(pd[id],'limite sem entrada: '+id);
  const withZ=Object.entries(pd).filter(([,p])=>Array.isArray(p.zonas)&&p.zonas.length);assert.equal(withZ.length,37);assert.equal(withZ.filter(([,p])=>p.auditado).length,11);assert.equal(withZ.filter(([,p])=>p.confianca==='baixa').length,6);
  assert(withZ.every(([,p])=>p.confianca==='baixa'||p.confianca==='média'));assert.equal(Object.values(pd).filter(p=>!p.zonas?.length&&p.diplomaUrl).length,128);
  for(const p of Object.values(pd))if(p.diplomaUrl)assert(/^https:\/\/[^\s]+$/.test(p.diplomaUrl),'diplomaUrl inválido');
  assert.equal(pd['2700'].vigencia!=='em vigor'&&pd['794'].vigencia!=='em vigor',true);assert.equal(pd['535'].municipio,'Sesimbra');assert.equal(pd['1054'].municipio,'Sesimbra');assert.equal(pd['2787'].municipio,'Sintra');
  assert.equal(env.planRules({hits:[hit('snitpp','x',{planKind:'pp'},[{properties:{idigt:732,nome:'PP mínimo'}}])]},pd).length,0);
  const kept=env.dedupPlans([hit('snitpp','x',{planKind:'pp'},[{properties:{idigt:2916,nome:'PP Bacelos'}}]),hit('pbaclim','PP Bacelos — limite cartográfico')]);assert.equal(kept.length,1);
  const rules=env.planRules({hits:kept},pd);assert.equal(rules.length,1);assert.equal(rules[0].id,'2916');
  const rows=env.planRuleRows(rules[0]);assert.equal(rows.length,pd['2916'].zonas.length);assert(rows.every(r=>r[0]&&r[1].length<4000));
  assert.match(env.planRuleNote(rules[0]),/só substitui o PDM em parte/);assert.match(env.planRuleNote({...pd['725']}),/Vigência por confirmar/);}
 // Achados da auditoria ao código (17/12/2026).
 assert.equal(env.planAnswer({municipalities:['coimbra'],sourceIds:['snitpp','snitpu'],missing:[],hits:[],point:true}),null);
 assert.equal(env.planAnswer({municipalities:['moita','coimbra'],sourceIds:['snitpp','snitpu'],missing:[],hits:[]}),null);
 assert.equal(env.planAnswer({municipalities:['moita'],sourceIds:['snitpp','snitpu'],missing:[],hits:[],pending:1}),null);
 assert.equal(env.planAnswer({municipalities:['lisboa'],sourceIds:['snitpp','snitpu'],missing:[],hits:[hit('lpp','PP indicados como eficazes pela Câmara')]}),null);
 {const d=env.dedupPlans([hit('snitpp','x',{planKind:'pp'},[{properties:{idigt:752,nome:'Plano de Pormenor da Área Central do Cacém',suspensao:'AVISO 14845/2024/2 · 2024-07-18'}}]),hit('snpp','PP em vigor — limites publicados')]);
  assert.equal(d.length,1);assert.equal(d[0].d.id,'snpp');assert.equal(d[0].snit.length,1);
  r=env.hierarchy({hits:d},T);assert.equal(r.top,'pp');assert.match(r.notes[0],/possivelmente caducada/);
  d[0].snit[0].properties.suspensao='AVISO 1/2026 · 2026-01-10';r=env.hierarchy({hits:d},T);assert.equal(r.top,'mp');assert.match(r.line,/pode ser parcial/);}
 r=env.hierarchy({hits:[hit('pcanlotes','PP Quinta do Canastra / Terrim — parâmetros máximos dos lotes',{scope:'lot'})]},T);assert.equal(r.top,'pp');
 r=env.hierarchy({hits:[hit('saugi','AUGI — reconversão e alvarás')]},T);assert.equal(r.top,'pdm');
 r=env.hierarchy({hits:[hit('mced','Áreas de cedência — processos e alvarás',{scope:'cession'})]},T);assert.equal(r.top,'pdm');
 r=env.hierarchy({total:1200,hits:[{...hit('snitpp','Planos de pormenor em vigor (SNIT)',{planKind:'pp'},[{properties:{nome:'Plano de Pormenor X'}}]),area:14}]},T);assert.equal(r.top,'pdm');assert.match(r.notes[0],/toca o terreno em cerca de 14 m²/);
 r=env.hierarchy({total:1200,hits:[{...hit('snitpp','Planos de pormenor em vigor (SNIT)',{planKind:'pp'},[{properties:{nome:'Plano de Pormenor X'}}]),area:432}]},T);assert.equal(r.top,'pp');assert.match(r.line,/cerca de 36 % do terreno/);
 r=env.hierarchy({hits:[hit('lplanHist','PU / PP — elaboração, alteração ou revogados')]},T);assert.equal(r.top,'pdm');assert.match(r.notes[0],/^Procedimento de plano registado/);
 r=env.hierarchy({hits:[hit('lpp','PP indicados como eficazes pela Câmara',{},[{properties:{NOME:'A'}},{properties:{NOME:'B'}}])]},T);assert.match(r.line,/2 planos neste local \(A; B\)/);
 {const free={...base,municipalities:['moita']};assert.notEqual(env.ruleTheoryGate(free,1000,false),null,'controlo: sem medidas preventivas o cenário não é suprimido');}
 // Servidão militar sobre o terreno: o cenário aparece como condicional, com o parecer da Defesa à cabeça do que falta (desempate de 19/12/2026; as duas coleções da DGT).
 {const free={...base,municipalities:['moita']};for(const [id,label] of [['militars','Defesa militar — servidão'],['militar','Defesa militar — zonas']]){const r=env.ruleTheoryGate({...free,hits:[...(free.hits||[]),{d:{id,label,group:'Condicionantes vetoriais DGT'},features:[{properties:{}}]}]},1000,false);assert.ok(Array.isArray(r)&&/^Servidão militar: .*Defesa Nacional/.test(r[0]),'servidão militar passa a condição do cenário: '+id);}}
 // Carta anterior ao diploma: o cenário aparece, com a confirmação da planta em vigor.
 {const free={...base,municipalities:['moita']};const r=env.ruleTheoryGate(free,1000,true);assert.ok(Array.isArray(r)&&r.some(x=>/anterior à última alteração do PDM/.test(x)),'carta anterior passa a condição do cenário');}
 const mpCtx={...base,hits:[{d:{id:'mnal',label:'Medidas preventivas — novo aeroporto'},features:[{properties:{}}]}]};
 assert.equal(env.reportDecision(mpCtx).status,'Regime restritivo — admissibilidade por confirmar');
 assert.equal(env.ruleTheoryGate({...mpCtx,municipalities:['montijo']},1000,false),null);
 // Medidas preventivas do aeroporto: zona com parecer da ANAC mostra o cenário condicional; zona de proibição (art. 3.º da RCM 30/2026) ou sem zona lida continua a esconder.
 {const z=d=>({...base,municipalities:['montijo'],hits:[{d:{id:'mnal',label:'Medidas preventivas — novo aeroporto'},features:[{properties:{DESIGNACAO:d}}]}]});
  const r=env.ruleTheoryGate(z('Zona 6A'),1000,false);assert.ok(Array.isArray(r)&&r.some(x=>/parecer vinculativo da ANAC.*Zona 6A|Zona 6A.*ANAC/.test(x)),'MP do aeroporto, zona 6A: cenário com parecer da ANAC');
  for(const d of ['Zona 1','Zona 5N','Zona 5AA','Zona 5CC'])assert.equal(env.ruleTheoryGate(z(d),1000,false),null,'MP do aeroporto, zona de proibição: '+d);}
 assert.match(env.reportNextAction({...mpCtx,municipalities:['montijo']}),/medidas preventivas/);
 const ppCtx={...base,hits:[{d:{id:'snitpp',label:'Planos de pormenor em vigor (SNIT)',planKind:'pp'},planning:true,features:[{properties:{nome:'Plano de Pormenor X'}}]}]};
 assert(env.reportDecision(ppCtx).reasons.some(x=>/^Manda: Plano de Pormenor X/.test(x)));
 assert.match(env.reportNextAction({...ppCtx,municipalities:['lisboa']}),/regulamento e a planta/);
}
{
 // Grelha de 1500 m da folha 7, depósito 131/2020. Os 11 pontos de controlo não entraram no ajuste.
 // SHA-256 do JPEG SNIT 2887 × 2771 observado em 16/12/2026
 // 364e19e7e28f5b53e40b35b2a15033d92a6a9a76610d61a19b5933ba677b0f12
 const controls=[
   [-93500,-108500,582.1925,2619.5094],
   [-90500,-98000,1223.2883,374.8788],
   [-89000,-96500,1544.0861,54.0508],
   [-87500,-96500,1864.8851,54.0593],
   [-84500,-96500,2506.0308,54.0472],
   [-83000,-99500,2826.8131,695.1602],
   [-83000,-101000,2826.8068,1016.0511],
   [-83000,-104000,2826.7922,1657.1239],
   [-89000,-108500,1544.1154,2619.5637],
   [-86000,-107000,2185.5881,2298.7273],
   [-84500,-105500,2506.0884,1978.0155]
 ];
 const residuals=controls.map(([e,n,px,py])=>{
   const [x,y]=env.lpSheetPixel([e,n]);
   return Math.hypot(x-.5-px,y-.5-py)*4.678;
 });
 assert(Math.max(...residuals)<1.63);
 assert(Math.sqrt(residuals.reduce((sum,r)=>sum+r*r,0)/residuals.length)<.88);
 assert.throws(()=>env.lpSheetPixel([-9.15,38.72]),/Fora da folha/);
 assert.throws(()=>env.lpSheetPixel([NaN,NaN]),/Fora da folha/);
 // Recorte GetMap da mesma folha. EPSG:3763, colunas para leste e linhas para sul.
 for(const [e,n] of controls){
   const crop=new URL(env.lpLisbonCrop(...env.lpSheetPixel([e,n]),3.4));
   const q=crop.searchParams;
   assert.equal(crop.hostname,"servicos.dgterritorio.pt");
   assert.equal(q.get("LAYERS"),"Planta_de_Ordenamento_-_7_-_Acessibilidades_e_Transportes");
   assert.equal(q.get("CRS"),"EPSG:3763");
   const [w,s,east,north]=q.get("BBOX").split(",").map(Number);
   assert(w<e&&s<n&&east>e&&north>n);
   assert(Math.abs((east+w)/2-e)<.001&&Math.abs((north+s)/2-n)<.001);
   assert(Math.abs((east-w)/800-(north-s)/470)<.0001);
 }
 assert.throws(()=>env.lpLisbonCrop(0,0,0),/Escala/);
 // Três controlos visuais por folha frente às ortoimagens DGT OrtoSat2023.
 // Os pares são históricos e não constituem uma calibração nem um limiar de incidência.
 const controlsRen=[
   ["am1",-95641,-101898,-95634,-101914],
   ["am2",-93906,-103899,-93890,-103906],
   ["am3",-96465,-99839,-96453,-99850],
   ["se1",-86748,-136568,-86728,-136545],
   ["se2",-94263,-138335,-94213,-138338],
   ["se3",-87498,-125758,-87488,-125744]
 ];
 for(const [id,x,y,ox,oy] of controlsRen){
   const city={am:"amadora",lo:"loures",se:"sesimbra"}[id.slice(0,2)];
   const [sheet]=env.lpReserveCharts({municipalities:[city]});
   assert.deepEqual([...env.lpReservePixel(sheet,[x,y])],[x,-y]);
   assert.throws(()=>env.lpReservePixel(sheet,[y,Math.abs(x)]),/Fora/);
   const p=new URL(env.lpDgtCrop("REN_"+sheet.dico+"_1",sheet.layer,ox,oy,800,470)).searchParams;
   const [w,s,e,n]=p.get("BBOX").split(",").map(Number);
   assert(w<x&&x<e&&s<y&&y<n);
   assert.equal((w+e)/2,ox);
   assert.equal((s+n)/2,oy);
   assert.equal(p.get("LAYERS"),"Carta_da_REN_-_"+city[0].toUpperCase()+city.slice(1));
 }
 assert.equal(env.lpReserveCharts({municipalities:["barreiro","alcochete","montijo"]}).length,0);
 // Loures tem a REN de 2025 em vetor da Câmara (loRen): sem folha de imagem.
 assert.equal(env.lpReserveCharts({municipalities:["loures"]}).length,0);
 // Dez cruzes de controlo fora do ajuste, centros de píxel em cada recorte SNIT 129/2026.
 // SHA-256 C2.1 9ef4537f131ebaca721cf8d1cc5fa7d7fa89b63806c43c40311b37d83beaf879
 // SHA-256 C3.6 73650db6d20350643fa98eeb137670e5ca4254855b9933004b0df1a4ca6b4e4d
 const checkSetubal=[
   [-77500,-122500,470.1797,358.1899,470.1855,358.1641],
   [-62500,-122500,2501.2942,358.2468,2501.2942,358.2468],
   [-57500,-122500,3178.3378,358.2512,3178.3378,358.2512],
   [-72500,-125000,1147.2318,696.69,1147.2314,696.6897],
   [-80000,-130000,131.9353,1373.6411,132.0614,1373.6252],
   [-77500,-132500,470.282,1712.1407,470.5005,1712.1327],
   [-70000,-132500,1485.702,1712.1562,1485.702,1712.1562],
   [-67500,-132500,1824.2651,1712.1575,1824.2651,1712.1575],
   [-62500,-132500,2501.2887,1712.16,2501.2887,1712.16],
   [-55000,-132500,3516.5614,1712.152,3516.9169,1712.5735]
 ];
 for(const [e,n,x1,y1,x2,y2] of checkSetubal){
   const [x,y]=env.lpSetubalPixel([e,n]);
   assert(Math.hypot(x-.5-x1,y-.5-y1)*7.387<1.7);
   assert(Math.hypot(x-.5-x2,y-.5-y2)*7.387<3.8);
 }
 assert.throws(()=>env.lpSetubalPixel([-8.893,38.5243]),/Fora da folha/);
 assert.throws(()=>env.lpSetubalPixel([NaN,NaN]),/Fora da folha/);
 // Zona 11 do depósito 129/2026. A parte que se manteve verde
 // pertence ao mesmo FID 202569 de 2025 que a parte alterada.
 const old={fid:202569,dtcc:"1512",municipio:"SETÚBAL",classe_2021:"Solo Urbano",area_ha:2.58543,
   data_pub_origem:"2025-01-28T00:00:00",registo_ou_deposito:"03.15.12/PDM/03/2025/20",
   categoria_2021:"Espaço Verde",designacao_no_plano:"Solo Urbano - Espaços Verdes de Recreio e Lazer"};
 const change=(override,id=old.fid)=>env.lpChange2026({id,properties:{...old,...override}});
 assert.equal(change({})[3],null);
 for(const key of Object.keys(old))assert.equal(change({[key]:null}),null,key);
 assert.equal(change({},202528),null);
 assert.equal(change({area_ha:2.58544}),null);
 assert.equal(change({registo_ou_deposito:"03.15.12/PDM/02/2026/129"}),null);
 const marked=env.lpMarkedZone(old,["parcial"]);
 assert.equal(env.lpZoneGap({p:old}),null);
 assert.equal(env.testRule(marked,null),null);
 assert.match(env.lpZoneGap({p:marked}).message,/parte desta zona verde/);
 assert.equal(env.reportDecision({...base,zones:[{p:marked}]}).status,"Viabilidade não determinada");
 // Carta C2.1 de 2026 comparada com a CRUS de 2025: sem aviso de versão fora do limite alterado.
 assert.equal(env.lpLegalVersion(old).latest,"");
 assert.equal(env.lpLegalVersion(marked).latest,"2026-09-30");
 assert.equal(env.lpLegalVersion({...old,registo_ou_deposito:"03.15.12/PDM/01/2024/1"}).latest,"2026-09-30");
 vm.runInContext(html.slice(html.indexOf('function lpRingPosition('),html.indexOf('function lpOgcMatchedCount(')),env);
 const square={type:"Polygon",coordinates:[[[-8.873,38.531],[-8.868,38.531],[-8.868,38.534],[-8.873,38.534],[-8.873,38.531]]]};
 const at=(x,y)=>env.lpSetubalPoint2026({id:old.fid,geometry:square,properties:old},x,y);
 assert.equal(at(-8.8707249,38.5324418).designacao_no_plano,"Solo Urbano - Espaços Centrais Consolidados");
 assert.equal(at(-8.8695927,38.5323143).designacao_no_plano,old.designacao_no_plano);
 assert.equal(env.lpZoneRevised({p:at(-8.8695927,38.5323143)}),false);
 assert.equal(env.lpZoneRevised({p:at(-8.8700066,38.5324618)}),true);
 assert.equal(at(-8.9,38.5),old);
}
{
  // Registos do SIG municipal. Só a sobreposição é simulada neste teste.
  vm.runInContext(html.slice(html.indexOf("function titleCase(s)"),html.indexOf("function lpPointLink(")),env);
  env.amlSnit="https://snit-sgt.dgterritorio.gov.pt/igt";
  const ops=read("data/palmela-loteamentos-sig.json").records;
  const gapsFor=(properties,other={})=>env.lpSelectionGaps({...base,municipalities:["palmela"],hits:[{d:{id:"plot"},features:[{properties}]}],...other});
  const docs=ops.filter(p=>gapsFor(p).length);
  assert.deepEqual(docs.map(p=>p.numalvara).sort(),["079","125","173","175","218","252"]);
  for(const [id,n,first,last] of [["088",3,"088.pdf#page=1","88_adt1.PDF#page=1"],["218",5,"218.pdf#page=1","218_alt3.pdf#page=1"],["268",2,"268_alt1.pdf#page=1","268_alt2.pdf#page=2"]]){
    const p=ops.find(p=>p.numalvara===id),files=env.lpPalmelaFiles(p);
    assert.equal(files.length,n);
    assert(files[0][1].endsWith("alvara_"+first));
    assert(files.at(-1)[1].endsWith("alvara_"+last));
    if(id==="268")assert.match(files.at(-1)[0],/mesma alteração/);
    if(id==="268")for(const delta of [{objectid:0},{nprocesso:"L-1/00"},{alteracoes:"2"}]){
      const [issue]=gapsFor({...p,...delta});
      assert.match(issue.message,/confirme a correspondência/);
    }
    if(id==="218"){
      const [issue]=gapsFor(p);
      assert.match(issue.message,/mapas de quantidades e orçamentos/);
      assert(issue.link[1].endsWith("alvara_218_protocolo.pdf#page=2"));
    }
    for(const delta of [{objectid:0},{nprocesso:"L-1/00"},{lpPermitConflict:true},{alteracoes:"99"},{sitproc:"Indeferido"},{docalvara:""},{numalvara:"000"}])
      assert.equal(env.lpPalmelaFiles({...p,...delta}).length,0);
  }
  for(const p of docs){
    const warnings=gapsFor(p,{pending:3});
    assert.equal(warnings.length,1);
    assert.match(warnings[0].message,new RegExp("Alvará "+p.numalvara));
    assert.match(warnings[0].link[1],/^https:\/\/(geoportal|www)\.cm-palmela\.pt\//);
  }
  assert.equal(gapsFor(ops.find(p=>p.numalvara==="220")).length,0);
  const hit={d:{id:"loRenEx"},features:[{renInterior:true,properties:{codigo:"E141",diploma:"Aviso n.º 18051/2024/2"}}]};
  const casal=(h=hit,over={})=>env.lpCasalDosReis({municipalities:["Loures"],point:true,hits:[h],...over});
  const edited=edits=>({...hit,features:[{...hit.features[0],...edits}]});
  assert(casal());
  assert(!casal(hit,{pending:1}));
  assert(!casal({...hit,limited:true}));
  assert(!casal(edited({renInterior:false})));
  assert(!casal(edited({renOverlap:.01}),{point:false}));
  assert(casal(edited({renOverlap:.02}),{point:false}));
  assert(!casal({...hit,d:{id:"loRenIn"}}));
  assert(!casal(edited({properties:{codigo:"E141",diploma:"Aviso 30872/2025/2"}})));
  const parent={nprocesso:"L-3/80",numalvara:"079",objectid:1295,alteracoes:3,docalvara:"https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/alvara_079.htm"};
  assert.equal(env.lpActs079(parent).length,4);
  for(const other of [{objectid:10},{alteracoes:4},{nprocesso:"L-2/80"},{lpPermitConflict:true},{numalvara:79}])assert.equal(env.lpActs079({...parent,...other}).length,0);
  const local={d:{id:"maPdm",label:"PDM municipal",group:"Mafra"}};
  const getGaps=(map,municipio="Mafra")=>env.lpSourceGaps([municipio],[local],map);
  assert.match(getGaps(new Map())[0].message,/Não foi possível consultar agora/);
  const sources=[local,{d:{...local.d,id:"other",label:"Outro plano"}}];
  const issues=new Map([["maPdm","auth"],["other","timeout"]]);
  const mixed=env.lpSourceGaps(["Mafra"],sources,new Map(),issues);
  assert.match(mixed[0].message,/autenticação · PDM municipal.*Tempo de resposta excedido · Outro plano/);
  const retry=env.lpSourceGaps(["Mafra"],sources,new Map([["other",{features:[]}]]),issues);
  assert.doesNotMatch(retry[0].message,/Tempo de resposta/);
  assert.equal(getGaps(new Map(),"Sintra").length,0);
  assert.match(getGaps(new Map([["maPdm",{limited:true}]]))[0].message,/Resposta parcial/);
  assert.equal(getGaps(new Map([["maPdm",{features:[]}]] )).length,0);
  const empty={...base,point:true,zones:[],municipalities:[]};
  assert.equal(env.lpSelectionGaps({...empty,classificationPending:true}).length,0);
  assert.match(env.lpSelectionGaps(empty)[0].message,/sem correspondência/);
  assert.match(env.lpSelectionGaps({...empty,crusFailed:true})[0].message,/não foi possível/);
  assert.match(env.lpSelectionGaps({...empty,crusUnreadable:true})[0].message,/interpretar os dados recebidos/);
  assert.match(env.lpSelectionGaps({...empty,crusPartial:true})[0].message,/parcial/);
}
assert.match(env.reportDecision(base).status,/Potencial a verificar/);
assert.match(env.reportDecision({...base,zones:[],complete:false}).status,/não determinada/);
assert.match(env.reportDecision({...base,zones:[...base.zones,...base.zones]}).status,/não determinada/);
assert.match(env.reportDecision({...base,zones:[{p:{classe_2021:'Solo Rústico',categoria_2021:'Espaço Agrícola'}}]}).status,/restritivo/);
assert.match(env.reportDecision({...base,hits:[{planning:true,d:{label:'Unidade de execução'}}]}).status,/condicionado/);
assert.match(env.reportDecision({...base,missing:['REN']}).status,/Viabilidade não determinada/);
// PDM-026: a falha de uma fonte secundária fica «por confirmar» e não apaga o veredicto; a de uma essencial continua a suspendê-lo.
{
  const sec=['Regime florestal','AUGI — levantamento DGT 2024'];
  const soft=env.reportDecision({...base,missing:sec,secondary:sec});
  assert.match(soft.status,/^Potencial condicionado/);
  assert(soft.reasons.some(r=>/^Por confirmar · Regime florestal, AUGI/.test(r)));
  assert(!soft.reasons.includes('Existem fontes sem verificação completa'));
  assert.match(env.reportNextAction({...base,missing:sec,secondary:sec}),/fonte oficial: Regime florestal/);
  // Sem a lista de secundárias, ou com uma essencial em falta, mantém-se a suspensão.
  assert.match(env.reportDecision({...base,missing:sec}).status,/Viabilidade não determinada/);
  assert.match(env.reportDecision({...base,missing:[...sec,'REN — área vetorial'],secondary:sec}).status,/Viabilidade não determinada/);
  assert.match(env.reportDecision({...base,missing:sec,secondary:sec,pending:1}).status,/Viabilidade não determinada/);
  assert.match(env.reportDecision({...base,missing:sec,secondary:sec,complete:false}).status,/Viabilidade não determinada/);
  // Resposta parcial: secundária com incidência condiciona; municipal suspende.
  const hit=(id,label,group)=>({d:{id,label,group},features:[{properties:{}}],limited:true});
  assert.match(env.reportDecision({...base,hits:[hit('forestDgt','Regime florestal','Condicionantes nacionais')]}).status,/^Potencial condicionado/);
  assert.match(env.reportDecision({...base,hits:[hit('mx','Zonas inundáveis','Setúbal')]}).status,/Viabilidade não determinada/);
  // Em solo rústico a falha secundária não melhora o regime restritivo.
  const rural={...base,zones:[{p:{classe_2021:'Solo Rústico',categoria_2021:'Espaço Agrícola',designacao_no_plano:'Agrícola'}}]};
  assert.match(env.reportDecision({...rural,missing:sec,secondary:sec}).status,/^Regime restritivo/);
  // A falha nunca melhora o estado: zona que não é urbana nem restritiva continua por determinar.
  const other={...base,zones:[{p:{classe_2021:'Outra',categoria_2021:'Equipamento',designacao_no_plano:'Equipamento'}}]};
  assert.match(env.reportDecision(other).status,/Viabilidade não determinada/);
  assert.match(env.reportDecision({...other,missing:sec,secondary:sec}).status,/Viabilidade não determinada/);
  // Forma real dos dados: a resposta parcial vem em missing e em hits ao mesmo tempo.
  const both=env.reportDecision({...base,missing:['Regime florestal'],secondary:sec,hits:[hit('forestDgt','Regime florestal','Condicionantes nacionais')]});
  assert.match(both.status,/^Potencial condicionado/);assert.equal(both.unconfirmed.length,1);
  // A lista é fechada: ids existentes, de âmbito nacional, sem REN nem RAN (as zonas de servidão de estradas, ferrovia e alta tensão entraram em 17/12/2026), com etiqueta única.
  {
    const ids=[...html.match(/const lpSecondaryIds=new Set\((\[[^\]]+\])\)/)[1].matchAll(/"([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,29);
    const labels=new Set();
    for(const id of ids){
      const line=html.split('\n').find(l=>l.includes('{"id":"'+id+'","group":'));
      assert(line,'camada secundária inexistente: '+id);
      const d=JSON.parse(line.trim().replace(/,$/,''));
      assert(/^(?:Condicionantes (?:APA|nacionais|vetoriais DGT)|Instrumentos nacionais)$/.test(d.group),id);
      assert(!d.linear&&!/^(?:renv|renl|ranv)$/.test(id),id);
      assert(!labels.has(d.label));labels.add(d.label);
    }
  }
  assert(html.includes('secondary:lpSecondaryLabels(active)')&&html.split('secondary:lpSecondaryLabels(chosen)').length===3);
  // O cálculo estrito continua suspenso enquanto houver qualquer fonte por confirmar.
  assert(!env.interpretGate({...base,total:1000,totalSources:5,missing:sec,secondary:sec},{area:1000}).ok);
}
assert.match(env.reportDecision({...base,hits:[{d:{linear:true,label:'REN — elementos lineares'}}]}).status,/Viabilidade não determinada/);
assert(env.reportDecision({...base,point:true}).reasons.some(x=>x.includes('Consulta pontual')));
assert.equal(env.reportArithmetic(1000,.6,40,'art. 1',true).construction,600);
assert.equal(env.reportArithmetic(73532,.02,null,'Teste',true,900).construction,900);
assert.equal(env.reportArithmetic(73532,.02,null,'Teste',true,900).byIndex,1470.64);
assert.equal(env.reportArithmetic(1000,.6,40,'Teste',true,900).construction,600);
assert.equal(env.reportArithmetic(1000,null,null,'Teste',true,0).construction,0);
assert.equal(env.reportArithmetic(1000,null,null,'Teste',true,-1),false);
assert.equal(env.reportArithmetic(1000,null,null,'Teste',false,900),false);
{
 const calc=env.lpParkingModel,blank=[null,null,null,null];
 assert.equal(calc(blank,blank,4),null);
 const mixed=calc([2,4,1,null],[6,4,null,2],7);
 assert.equal(mixed.demand.base,10);
 assert.equal(mixed.demand.public,2);
 assert.deepEqual(Array.from(mixed.options[0].limits),[6,4,3,2]);
 assert.deepEqual(Array.from(mixed.options[1].limits),[10,6,5,3]);
 assert.equal(mixed.options[1].squareMetres,300);
 const fractional=calc([null,1,null,null],[1,1,0,null],null);
 assert.equal(fractional.demand.base,1.5);
 assert.equal(fractional.demand.public,.3);
 assert.equal(fractional.options[1].limits,null);
 const publicLimit=calc([null,10,null,null],[8,7,0,2],10);
 assert.equal(publicLimit.options[1].limits[1],6);
 assert.equal(publicLimit.demand.public,3);
 assert.equal(calc(blank,[10,20,0,0],null).options[1].limits[0],0);
 assert.equal(calc(blank,[null,null,12,3],null).options[0].limits[3],4);
 assert.throws(()=>calc([1,1,2,null],blank,5),/soma/);
 assert.throws(()=>calc(blank,[null,8,null,3],null),/primeira cave/);
 for(const bad of [NaN,-1,1.5,Infinity])assert.throws(()=>calc([bad,null,null,null],blank,null),/inteiros/);
 const inputs={use:'Habitação',operation:'Construção nova'};
 const can=(changes,override={})=>env.lpParkingEligible({...base,total:1000,totalSources:1,zones:[{p:{municipio:'Setúbal',data_pub_origem:'2026-09-30',
   classe_2021:'Solo Urbano',categoria_2021:'Espaço Habitacional',designacao_no_plano:'Solo Urbano - Espaços Habitacionais a Consolidar -Tipo I',...changes}}],...override},inputs);
 assert(can({}));
 assert(!can({classe_2021:'Solo Rústico'}));
 assert(!can({categoria_2021:'Espaço industrial'}));
 assert(!can({designacao_no_plano:'Não Atribuído'}));
 assert(!can({},{missing:['REN']}));
 assert(!can({},{municipalities:['Setúbal','Palmela']}));
}
{
 const calc=env.lpLisbonParking,pub='Loteamento',build='Construção nova',empty=[null,null,null,null];
 const mixed=calc([3,null,1],[3,2,0,1],4,pub,400);
 const results=v=>JSON.parse(JSON.stringify(v));
 assert.deepEqual(results(mixed.zones.map(r=>[r.required,r.gaps,r.range])),[
  [4,[1,0],[0,1]],[4,[1,0],[1,2]],[5,[2,0],[2,3]],[5,[2,0],[2,3]]
 ]);
 assert.equal(calc([null,1,null],empty,1,pub,150.01).zones[1].required,2);
 assert.equal(calc([1,null,null],empty,1,pub,150).zones[1].required,1);
 assert.deepEqual(results(calc([10,0,0],empty,10,pub,1000).zones.map(z=>z.required)),[7,9,10,10]);
 assert.deepEqual(results(calc([1,0,0],empty,1,pub,400.01).zones[1].range),[2,2]);
 const noPublic=calc([1,0,0],[null,null,null,500],1,build,500);
 assert.equal(noPublic.publicPlaces,null);
 assert(noPublic.zones.every(z=>z.range===null));
 const totalOnly=calc([null,null,null],empty,5,build,null);
 assert.equal(totalOnly.program,5);
 assert(totalOnly.zones.every(z=>z.required===null));
 assert.equal(calc([null,null,null],empty,null,build,null),null);
 for(const [mix,sp,n] of [[[1,0,null],150,1],[[0,1,null],150.01,2],[[2,1,null],420,4]]){
  const house=calc(mix,empty,mix[0]+mix[1],pub,sp,true);
  assert(house.houses&&house.zones.every(z=>z.required===n));
 }
 assert.throws(()=>calc([0,1,null],empty,1,pub,150,true),/insuficiente/);
 assert.throws(()=>calc([0,1,1],empty,2,pub,360,true),/tipo de habitação/);
 assert.throws(()=>calc([0,2,0],empty,2,pub,300),/insuficiente/);
 assert.throws(()=>calc([2,0,1],empty,5,pub,null),/soma/);
 assert.throws(()=>calc([1,0,0],[null,1,null,null],1,build,null),/primeira cave/);
 assert.throws(()=>calc([1,0,0],empty,1,pub,147.003),/decimais/);
 assert.throws(()=>calc([1,0,0],empty,1,'A definir',null),/Operação/);
 for(const bad of [NaN,-1,1.5,Infinity])assert.throws(()=>calc([bad,0,0],empty,1,build,null),/inteiros/);
 assert.match(env.lpLisbonParkingBlock({...base,totalSources:1,missing:['PU eficazes']}),/planos/);
 assert.match(env.lpLisbonParkingBlock({...base,totalSources:1,hits:[{planning:true,d:{label:'Plano de Pormenor'}}]}),/específico/);
 for(const label of ['PP eficazes — delimitação municipal','PU eficazes — delimitação municipal']){
  const hit={planning:true,d:{label}};
  assert.match(env.lpLisbonParkingBlock({...base,totalSources:1,hits:[hit]}),/específico/);
  hit.features=[{properties:{NOME:'PU do Vale de Santo António'}}];
  assert.match(env.lpLisbonParkingBlock({...base,totalSources:1,hits:[hit]}),/48.º/);
 }
}
assert.equal(env.reportArithmetic(1000,.6,40,'art. 1',true).footprint,400);
assert.equal(env.reportArithmetic(1000,.6,40,'',true),false);
assert.equal(env.reportArithmetic(1000,.6,40,'art. 1',false),false);
assert.equal(env.reportArithmetic(1000,.6,101,'art. 1',true),false);
assert.equal(env.reportArithmetic(null,null,null,'',false),null);
assert.match(env.reportNextAction({...base,point:true}),/limites reais/);
assert.match(env.reportNextAction({...base,hits:[{planning:true,d:{label:'Loteamento',scope:'lot'}}]}),/alvará/);
assert.match(env.reportNextAction({...base,hits:[{planning:false,d:{label:'REN'}}]}),/exceções do RJREN/);
{
  const fire=(...classes)=>({d:{id:'firev',label:'Perigosidade de incêndio rural'},features:classes.map(tipologia=>({properties:{tipologia}}))});
  const aviation={d:{label:'Servidões aeronáuticas'}};
  const action=(...hits)=>env.reportNextAction({...base,hits});
  const seixal=(codigo,lpBoundary=false)=>({d:{id:"suopg",label:"UOPG"},features:[{properties:{codigo,lpBoundary}}]});
  assert.match(action(seixal("UOPG41")),/cheia centenária/);
  for(const other of [seixal("UOPG410"),seixal("UOPG41",true),{...seixal("UOPG41"),limited:true}])
    assert.doesNotMatch(action(other),/rio Judeu/);
  assert.match(action(seixal("UOPG41"),{d:{label:'Medidas preventivas'}}),/medidas preventivas/);
  for(const f of [fire('Muito Baixa'),fire('Baixa'),fire(null),fire('não identificada'),{...fire('Alta'),limited:true}]){
    assert.match(action(f,aviation),f.limited?/aeronáutica|Repita a consulta/:/aeronáutica/);
    assert.equal(action(f,aviation),action(aviation,f));
    // Incêndio de classe baixa nunca é o próximo passo (especificação de textos, 19/12/2026, F13).
    if(!f.limited&&/^(Muito Baixa|Baixa)$/.test(f.features[0]?.properties?.tipologia??''))assert.doesNotMatch(action(f),/Incêndio rural/);else assert.match(action(f),/incêndio rural/i);
  }
  assert.match(action(fire(null)),/classe/);
  assert.match(action(aviation,fire('Baixa','Muito Alta',null)),/Muito Alta/);
  assert.match(action(fire('Elevada'),{d:{label:'Medidas preventivas'}}),/medidas preventivas/);
}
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


// Cross-municipality regression: every extracted rule is exercised for two operations.
const gateBase={...base,total:1000,zones:[{...base.zones[0],versionUnique:true}]};
const seixalOld={...gateBase,zones:[{versionUnique:true,p:{municipio:'Seixal',data_pub_origem:'2015-03-04'}}]};
assert(!env.interpretGate(seixalOld,{area:1000}).ok);
assert.match(env.reportDecision(seixalOld).reasons.join(' '),/Cartografia anterior/);
assert.equal(env.lpFormatBareArticles('123, 124–125'),'123.º, 124.º–125.º');
assert.equal(env.lpFormatBareArticles('123.º'),'123.º');
assert(env.interpretGate(gateBase,{area:1000}).ok);
const cadDiff={...gateBase,total:1000,cad:{area:1250}};
assert(!env.interpretGate(cadDiff,{area:1000}).ok);
assert.match(env.reportDecision(cadDiff).status,/Viabilidade não determinada/);
assert.match(env.reportNextAction(cadDiff),/diferença entre a área da DGT e a área medida/);
assert(env.interpretGate({...cadDiff,cad:{area:1001}},{area:1000}).ok);
const residualOnly={...gateBase,residuals:['CRUS · outra classificação']};
assert(!env.interpretGate(residualOnly,{area:1000}).ok);
assert.match(env.reportDecision(residualOnly).status,/Viabilidade não determinada/);
assert.match(env.reportDecision(residualOnly).reasons.join(' '),/Interseção residual/);
for(const m of ['Alcochete','Amadora','Barreiro','Montijo','Sesimbra']){
 const noRen={...gateBase,municipalities:['palmela',m]};
 // Sem carta vetorial publicada, o cenário não fica suspenso: passa a ter a ressalva expressa da REN por confirmar (decisão de 17/12/2026).
 for(const g of [env.interpretGate(noRen,{area:1000}),env.interpretGate({...noRen,point:true},{area:1000})]){assert(g.ok);assert(g.caveats.some(x=>/REN por confirmar/.test(x)));}
 assert(env.ruleTheoryGate(noRen,1000,false).some(x=>/REN por confirmar/.test(x)));
 assert.match(env.reportDecision(noRen).status,/Potencial condicionado/);
 assert.match(env.reportDecision(noRen).reasons.join(' '),/REN · sem carta vetorial oficial/);
 assert.match(env.reportDecision({...noRen,missing:['REN']}).status,/Viabilidade não determinada/);
 assert.match(env.reportDecision({...noRen,pending:1}).status,/Viabilidade não determinada/);
 assert.match(env.reportDecision({...noRen,residuals:['CRUS · outra classificação']}).status,/Viabilidade não determinada/);
 assert.match(env.reportDecision({...noRen,hits:[{d:{label:'REN'},limited:true}]}).status,/Viabilidade não determinada/);
 assert.match(env.reportDecision({...noRen,hits:[{d:{label:'REN — linhas',linear:true}}]}).status,/Viabilidade não determinada/);
 assert.match(env.reportNextAction(noRen),/regime da REN/);
}
assert(env.interpretGate({...gateBase,zones:[{...gateBase.zones[0],p:{...gateBase.zones[0].p,dtcc:'1502'}}]},{area:1000}).caveats.some(x=>/REN por confirmar/.test(x)));
// Em solo urbano, a servidão aeronáutica, a zona de proteção do património, a Rede Natura e o incêndio de classe baixa ficam como ressalva.
// Tudo o que pode proibir ou retirar área continua a suspender (auditoria de 17/12/2026).
{const h=(id,label,extra={},props={})=>({d:{id,label,...extra},features:[{properties:props}]});
const rustic={...gateBase,zones:[{...gateBase.zones[0],p:{...gateBase.zones[0].p,classe_2021:'Solo Rústico',categoria_2021:'Espaço Agrícola'}}]};
let g=env.interpretGate({...gateBase,hits:[h('aero','Servidões aeronáuticas'),h('zec','Rede Natura — ZEC'),h('odzp','Zonas de proteção de imóveis classificados')]},{area:1000});
assert(g.ok);assert.equal(g.caveats.length,3);assert.match(g.caveats.join(' '),/autorização da ANAC ou da Força Aérea/);assert.match(g.caveats.join(' '),/do ICNF/);
for(const x of [h('renv','REN — área vetorial'),h('ranv','RAN — área vetorial'),h('flood100f','Inundação fluvial — 100 anos'),h('apv','Áreas protegidas'),h('mdph','Domínio público hídrico'),h('mnal','Medidas preventivas — novo aeroporto'),h('sfire','Risco de incêndio alto/muito alto'),h('pocEros','POC — salvaguarda à erosão costeira'),h('x','Camada desconhecida'),h('patrimonio','Imóveis classificados — património'),h('odimov','Imóveis classificados'),
 h('loSobro','Povoamentos de sobreiro'),h('msobro','Montado de sobro'),h('forestDgt','Regime florestal'),h('militar','Defesa militar — zonas'),h('mcap','Perímetros de proteção de captações'),h('agua','Captações de águas subterrâneas'),h('elec','Rede elétrica — traçado'),h('road','Rede rodoviária nacional — traçado'),h('rail','Rede ferroviária — traçado'),h('pphist','Centro histórico de Palmela'),h('mcult','Proteção de valores culturais'),h('renl','REN — linhas',{linear:true})]){
 assert.equal(env.parecer(x,true),null,x.d.label);assert(!env.interpretGate({...gateBase,hits:[x]},{area:1000}).ok,x.d.label);}
// Solo rústico: Rede Natura e incêndio de classe baixa suspendem; REN ou RAN por confirmar também.
assert(!env.interpretGate({...rustic,hits:[h('zec','Rede Natura — ZEC')]},{area:1000}).ok);
assert(env.interpretGate({...rustic,hits:[h('aero','Servidões aeronáuticas')]},{area:1000}).ok);
const low=h('firev','Perigosidade de incêndio rural',{},{tipologia:'Baixa'});
assert.equal(env.parecer(low,true),'');assert.equal(env.parecer(low,false),null);assert.equal(env.parecer(h('firev','Perigosidade de incêndio rural',{},{tipologia:'Alta'}),true),null);assert.equal(env.parecer(h('firev','Perigosidade de incêndio rural',{},{tipologia:null}),true),null);
assert(!env.interpretGate({...rustic,hits:[low]},{area:1000}).ok);assert(env.interpretGate({...gateBase,hits:[low]},{area:1000}).ok);
for(const m of ['Alcochete','Montijo','Sesimbra']){const r=env.interpretGate({...rustic,municipalities:[m]},{area:1000});assert(!r.ok,m);assert.match(r.reasons.join(' '),/territorial da REN/);assert(!r.caveats.some(x=>/REN/.test(x)));assert.equal(env.ruleTheoryGate({...rustic,municipalities:[m]},1000,false).some(x=>/REN/.test(x)),true);}
const d=env.reportDecision({...gateBase,hits:[h('aero','Servidões aeronáuticas'),low]});assert.match(d.status,/Potencial condicionado/);
assert.match(env.capacityReason({...gateBase,hits:[h('aero','Servidões aeronáuticas'),low]},d),/Falta o parecer ou a autorização da ANAC ou da Força Aérea.*perigosidade de incêndio/);
assert.match(env.interpretGate({...gateBase,planEdge:['x']},{area:1000}).caveats.join(' '),/Limite de um plano a menos de 2 m/);
assert.match(env.caveatNote(g.caveats),/^Com ressalva · /);assert.equal(env.caveatNote([]),'');}
// Subzonas por ponto em cópias de vetores municipais, cruzadas com a designação CRUS.
{
 const c=vm.createContext({amlNorm:x=>String(x).normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()});
 const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
 vm.runInContext(cut('  function lpRingPosition(','  function lpGeometryCovers(')+cut('  function lpGeometryCovers(','  // A margem recupera candidatos')+cut(' const lpSubzoneFamilies=',' function lpSubzoneAttach(')+';globalThis.rows=lpSubzoneRows;globalThis.fits=lpSubzoneCompatible',c);
 const sample=read('data/aml-interpretation-review.json').spatialSample.results,one=m=>sample.find(x=>x.municipio===m);
 const at=(m,pt,d)=>c.rows(m,read('data/subzonas/'+m+'.geojson').features,pt[0],pt[1],d);
 const sx=at('seixal',one('seixal').pt,one('seixal').designation),mf=at('mafra',one('mafra').pt,one('mafra').designation);
 assert(sx.found&&/^ER 3 - altura máxima 8 m/.test(sx.rows[0][1])&&sx.rows.some(r=>r[0]==='UOPG'&&/UOPG41/.test(r[1])),'Seixal: subzona da amostra');
 assert(mf.found&&/Núcleo urbano de nível II/.test(mf.rows[0][1]),'Mafra: nível do núcleo da amostra');
 assert.equal(at('seixal',[-8.5,38.6],'Espaço Residencial').found,false);
 // A planta municipal e a CRUS divergem: não escolher subzona.
 const off=at('seixal',one('seixal').pt,'Espaço Verde');
 assert(!off.found&&off.mismatch&&/não coincidem/.test(off.rows[0][1]));
 assert(off.rows.some(r=>r[0]==='UOPG'&&/UOPG41/.test(r[1])),'A UOPG mantém-se quando a subzona diverge');
 // Onde a CRUS traz código ou localidade, a família sozinha não basta.
 for(const [m,z,d,ok] of [['alcochete','UAE2','Espaço Urbano de Atividades Económicas - UAE1',false],['alcochete','UAE2','Espaço Urbano de Atividades Económicas - UAE2',true],['alcochete','UCA','Espaço urbano consolidado -  Alcochete',false],['alcochete','UCA','Espaço urbano consolidado - Núcleo antigo de Alcochete',true],['alcochete','UC3','Espaço urbano consolidado -  São Francisco',true],['alcochete','UR3','Espaço urbano a reestruturar - Maçãs e Terroal/Fonte da Senhora',true],['alcochete','UR1','Espaço urbano a reestruturar - Maçãs e Terroal',false],['seixal','EN1','Solo Rural - Espaço Natural - Estuário',false],['seixal','EN2','Solo Rural - Espaço Natural - Estuário',true],['seixal','EN1','Espaço Natural',true],['seixal','ERG','Espaço Residencial',false],['seixal','EV','Espaço Verde',true]])assert.equal(c.fits(m,{subzona:z},d),ok,z+' / '+d);
 assert.equal(c.fits('mafra',{subzona:'nivel_II',tipo:'AE'},'Solo urbano - Espaços habitacionais - Áreas consolidadas'),false);
 // Mafra: o nível só filtra os parâmetros nas duas categorias cujo quadro tem linhas por núcleo.
 assert.equal(at('mafra',one('mafra').pt,'Solo urbano - Espaços habitacionais - Áreas consolidadas').level,'II');
 assert.equal(at('mafra',one('mafra').pt,'Solo urbano - Espaços habitacionais - Áreas a estruturar').level,'II');
 assert.equal(at('mafra',one('mafra').pt,'Solo urbano - Espaços verdes').level,null);
 assert.equal(at('mafra',one('mafra').pt,'Solo urbano - Espaços habitacionais - Áreas consolidadas de valor patrimonial').level,null);
 assert(at('mafra',one('mafra').pt,'Solo rústico - Espaços agrícolas de produção').mismatch);
 // Alcochete: a CRUS não numera a expansão; a planta do SNIT numera. Pontos conferidos com a CRUS em 17/12/2026.
 const ue=at('alcochete',[-8.9656,38.735296],'Espaço urbanizável de expansão - São Francisco/Alcochete');
 assert(ue.found&&/^UE3 · /.test(ue.rows[0][1]),'Alcochete: UE3');
 assert(/^UI2 · /.test(at('alcochete',[-8.943386,38.744264],'Espaço urbanizável industrial').rows[0][1]));
 assert(at('alcochete',[-8.9656,38.735296],'Espaço rural agrícola').mismatch);
 // Na amostra, a planta do SNIT dá rural onde a CRUS dá UC3: nada é acrescentado.
 const al=at('alcochete',one('alcochete').pt,one('alcochete').designation);
 assert(!al.found&&!al.rows.length,'Alcochete: sem subzona compatível não há linha');
 assert.deepEqual(Object.keys(read('data/subzonas/manifest.json')).sort(),['alcochete','mafra','seixal']);
 for(const m of ['seixal','mafra'])for(const f of read('data/subzonas/'+m+'.geojson').features)assert(f.properties.camada&&f.properties.subzona&&/Polygon$/.test(f.geometry.type),m);
 for(const f of read('data/subzonas/alcochete.geojson').features)assert(f.properties.camada&&/Polygon$/.test(f.geometry.type));
}
// PDM antigos: a categoria harmonizada fica por atribuir. Só uma designação de espaço urbano dispensa essa categoria.
{
 const old=(designacao_no_plano,classe_2021="Solo Urbano")=>env.reportDecision({...gateBase,zones:[{...gateBase.zones[0],p:{...gateBase.zones[0].p,classe_2021,categoria_2021:"Não Atribuída",designacao_no_plano}}]});
 for(const d of ["Espaço urbano consolidado - São Francisco","Espaço urbano","Urbano/Urbanizável","Espaço urbano e urbanizável - Espaço urbano - Área consolidada"])assert.doesNotMatch(old(d).status,/não determinada/,d);
 // Nome de classe com «urbanizável» não é regime restritivo; a subcategoria urbanizável ou verde continua a sê-lo.
 for(const d of ["Espaço urbano e urbanizável - Espaço urbano - Área consolidada","Espaço urbano e urbanizável - Espaço urbano Núcleo histórico e Área consolidada"])assert.doesNotMatch(old(d).status,/Regime restritivo|não determinada/,d);
 for(const d of ["Espaço urbano e urbanizável - Espaço urbanizável - Habitação programada de média densidade","Espaço urbano e urbanizável - Espaço verde de recreio e lazer existente","Espaço urbanizável de expansão - Samouco"])assert.match(old(d).status,/Regime restritivo/,d);
 for(const d of ["Equipamento previsto programado","Espaço de vocação turística previsto não programado","Espaço de investigação e desenvolvimento previsto programado","Espaço terciário previsto programado","Espaço industrial  previsto não programado"])assert.match(old("Espaço urbano e urbanizável - "+d).status,/Regime restritivo/,d);
 for(const d of ["Equipamento existente","Espaço industrial existente"])assert.doesNotMatch(old("Espaço urbano e urbanizável - "+d).status,/Regime restritivo/,d);
 {const r=old("Urbano/Urbanizável");assert.match(r.status,/Potencial condicionado/);assert.match(r.reasons.join(" "),/junta solo urbano e urbanizável.*art\. 115\.º, n\.º 1/);}
 assert.match(old("Urbano/Urbanizável","Solo Rústico").status,/Regime restritivo/);
 for(const d of ["Indefinida","Estuário","Transição","Espaço cultural - Barroca d'Alva","Espaço urbano a reestruturar","Espaço urbano não consolidado","Outros","-",""]){assert.match(old(d).status,/Viabilidade não determinada/,d);assert.match(old(d).reasons.join(" "),/Qualificação funcional insuficiente/,d);}
}
for(const [dtcc,name] of [['1106','Lisboa'],['1115','Amadora']]){
 const ctx={...gateBase,zones:[{...gateBase.zones[0],p:{...gateBase.zones[0].p,municipio:name,dtcc}}]};
 for(const point of [false,true]){
   const terrain={...ctx,point};
   assert.match(env.interpretGate(terrain,{area:1000}).caveats.join(' '),/RAN por confirmar/);
   assert.match(env.reportDecision(terrain).status,/Potencial condicionado/);
   assert.match(env.reportDecision(terrain).reasons.join(' '),/RAN · sem carta vetorial oficial em (Lisboa|Amadora)\. Confirme o limite na planta municipal em vigor\./);
   assert.match(env.reportNextAction(terrain),/RAN/);
   const suspension={...terrain,hits:[{d:{label:'Medidas preventivas e suspensão'}}]};
   assert.match(env.reportNextAction(suspension),/medidas preventivas/);
 }
}
// REN da DGT: «Áreas de exclusão» não são REN, a carta é datada e uma REN anterior ao PDM em solo urbano fica por confirmar.
{
 const feat=(tipologia,serv_data,serv_lei,extra={})=>({type:'Feature',geometry:{type:'Polygon',coordinates:[]},properties:{tipologia,serv_data,serv_lei,...(tipologia==='Áreas de exclusão'?{lpExclusao:true}:{}),...extra}});
 const hit=(...features)=>({d:{id:'renv',label:'REN — área vetorial'},features});
 const zone=(date,municipio='Cascais')=>({...gateBase.zones[0],p:{...gateBase.zones[0].p,municipio,classe_2021:'Solo Urbano',data_pub_origem:date}});
 const ren=feat('Reserva Ecológica Nacional','2016-01-18T00:00:00+00:00','PORTARIA 3/2016'),exc=feat('Áreas de exclusão','2024-06-20T00:00:00+00:00','AVISO 12668/2024/2');
 // Exclusão sozinha é contexto; com REN conta a REN.
 assert.equal(env.reportKind(hit(exc)),'context');
 assert.equal(env.reportKind(hit(ren)),'restriction');
 assert.equal(env.reportKind(hit(ren,exc)),'restriction');
 const alone=env.reportDecision({...gateBase,municipalities:['cascais'],hits:[hit(exc)]});
 assert.equal(alone.restrictions.length,0);
 assert.ok(env.interpretGate({...gateBase,municipalities:['cascais'],hits:[hit(exc)]},{area:1000}).reasons.every(r=>!/condicionante/.test(r)));
 assert.equal(env.reportDecision({...gateBase,municipalities:['cascais'],hits:[hit(ren,exc)]}).restrictions.length,1);
 // REN (não exclusão) em solo urbano impede a capacidade e dá «Potencial condicionado», sem motivo por datas.
 const old=(date,hits)=>({...gateBase,zones:[zone(date)],municipalities:['cascais'],hits});
 const d=env.reportDecision(old('2020-03-02',[hit(ren)]));
 assert.match(d.status,/Potencial condicionado/);
 assert.ok(d.reasons.some(r=>/Condicionantes com incidência/.test(r)),d.reasons.join('|'));
 assert.ok(!d.reasons.some(r=>/anterior ao PDM/.test(r)));
 assert.ok(!env.interpretGate(old('2020-03-02',[hit(ren)]),{area:1000}).ok);
 // Carta datada, uma só vez por camada.
 const carta=new Function(html.slice(html.indexOf(' function lpSrupCarta('),html.indexOf(' const lpRenExcluded='))+'return lpSrupCarta;')();
 assert.equal(carta({id:'renv'},[feat('Reserva Ecológica Nacional','2024-06-20T00:00:00+00:00','AVISO 12668/2024/2'),feat('Reserva Ecológica Nacional','2024-06-20T00:00:00+00:00','AVISO 12668/2024/2')]),'carta de 20/06/2024 (Aviso 12668/2024/2)');
 assert.equal(carta({id:'ranv'},[feat('x','1997-02-01','RCM 15/97')]),'carta de 01/02/1997 (RCM 15/97)');
 assert.equal(carta({id:'cad'},[ren]),'');assert.equal(carta({id:'renv'},[feat('x','','')]),'');
}
const matchedStart=html.indexOf('function lpOgcMatchedCount('),matchedEnd=html.indexOf('var amlQuerySeq=',matchedStart);
const ogcStart=html.indexOf('let lpNextDgtRetry='),ogcEnd=html.indexOf('async function wmsMeta(',ogcStart);
assert(matchedStart>=0&&matchedEnd>matchedStart&&ogcStart>=0&&ogcEnd>ogcStart,'OGC source missing');
const sourceDGT='https://ogcapi.dgterritorio.gov.pt/collections/';
const descriptor={d:{url:sourceDGT+'crus/items'}};
const zoneFeatures=[{id:1},{id:2}];
const next=[{rel:'next',href:'?offset=1'}];
const runOgc=(json,params,sourceDGT)=>new Function('json','params','sourceDGT','lpOgcSource',html.slice(matchedStart,matchedEnd)+html.slice(ogcStart,ogcEnd)+'return ogcFeatures;')(json,params,sourceDGT,(s,b,sig,m,official)=>official());
{
 const ok={type:'Feature',properties:{municipio:'Montijo'},geometry:{type:'Polygon',coordinates:[[[-9,38],[-8,38],[-8,39],[-9,38]]]}};
 const mixed=geometry=>({type:'FeatureCollection',features:[ok,{...ok,geometry}]});
 const test=page=>runOgc(async()=>page,v=>new URLSearchParams(v),sourceDGT)({d:{...descriptor.d,id:'crus'}},'-9,38,-8,39');
 assert.equal((await test(mixed({type:'MultiPolygon',coordinates:[ok.geometry.coordinates]}))).limited,false);
 const areas=page=>runOgc(async()=>page,v=>new URLSearchParams(v),sourceDGT)({d:{url:sourceDGT+'srup_ren_areal/items',group:'Condicionantes vetoriais DGT',id:'renv'}},'-9,38,-8,39');
 const valid={...mixed({type:'MultiPolygon',coordinates:[ok.geometry.coordinates]}),numberMatched:2,numberReturned:2};
 assert.equal((await areas(valid)).limited,false);
 assert.equal((await areas({...valid,features:[],numberMatched:0,numberReturned:0})).limited,false);
 for(const change of [{numberMatched:undefined},{numberMatched:1},{numberMatched:3},{numberReturned:0},{type:'Feature'},{features:[{...ok,id:1},{...ok,id:'1'}]}]){
   assert.equal((await areas({...valid,...change})).limited,true);
 }
 const ring=ok.geometry.coordinates[0];
 const hole=ring.map(([x,y])=>[-8.75+(x+9)*.5,38.1+(y-38)*.5]).reverse();
 assert.equal((await areas({...valid,...mixed({type:'Polygon',coordinates:[ring,hole]})})).limited,false);
 for(const page of [null,{type:'Feature'},mixed(null),mixed({type:'Polygon',coordinates:[ring,[...ring].reverse()]}),mixed({type:'Point',coordinates:[-9,38]}),mixed({type:'MultiPolygon',coordinates:[ok.geometry.coordinates,[]]}),mixed({type:'Polygon',coordinates:[[[-9,38],[-8,38],[-8,39],[-9,39]]]})]){
   await assert.rejects(test(page),{unreadable:true});
   if(page?.features){
     const result=await areas({...valid,...page});
     assert.equal(result.unreadable,true);
     assert.equal(result.limited,true);
     assert.deepEqual(result.features,[ok]);
   }
 }
}
{
 const srup={d:{url:sourceDGT+'srup_ren_areal/items'}};
 for(const reason of [new Error("HTTP 403"),new Error("HTTP 429"),new SyntaxError("JSON inválido")]){
   let calls=0;
   const lookup=runOgc(async()=>{calls++;throw reason;},v=>new URLSearchParams(v),sourceDGT);
   await assert.rejects(lookup(srup,'-9,38,-8,39'),reason);
   assert.equal(calls,1);
 }
 const controller=new AbortController();
 let calls=0;
 const lookup=runOgc(async()=>{calls++;controller.abort();throw new TypeError("fetch");},v=>new URLSearchParams(v),sourceDGT);
 await assert.rejects(lookup(srup,'-9,38,-8,39',controller.signal),TypeError);
 assert.equal(calls,1);
 let active=0,peak=0,started=0;
 const queued=runOgc(async()=>{
   started++;peak=Math.max(peak,++active);
   await new Promise(resolve=>setTimeout(resolve,2));
   active--;return {features:[]};
 },v=>new URLSearchParams(v),sourceDGT);
 const batch=Array.from({length:6},()=>queued(srup,'-9,38,-8,39'));
 const cancelled=queued(srup,'-9,38,-8,39',controller.signal);
 await Promise.all([...batch,assert.rejects(cancelled,{name:"AbortError"})]);
 assert.equal(peak,2);assert.equal(started,6);
}
const pages=async(responses)=>runOgc(async()=>{
 assert(responses.length,'unexpected additional OGC page');
 return responses.shift();
},v=>new URLSearchParams(v),sourceDGT)(descriptor,'-9,38,-8,39');
for(const features of [[],zoneFeatures.slice(0,1)]){
 const response=await pages([{features,numberMatched:2}]);
 assert(response.limited,'truncated OGC response must be partial without a next link');
 assert(!env.interpretGate({...gateBase,complete:!response.limited},{area:1000}).ok,'even full geometric coverage must not override incomplete OGC pagination');
}
for(const lastCount of [undefined,2]){
 const response=await pages([{features:[zoneFeatures[0]],numberMatched:2,links:next},{features:[zoneFeatures[1]],numberMatched:lastCount}]);
 assert.equal(response.limited,false,'complete pagination must not be partial');
 assert.deepEqual(response.features,zoneFeatures);
}
assert((await pages([{features:[zoneFeatures[0]],numberMatched:3,links:next},{features:[zoneFeatures[1]]}])).limited,'first page total must survive an omitted last page count');
assert((await pages(Array.from({length:4},()=>({features:[zoneFeatures[0]],links:next})))).limited,'pagination still open at the safety limit must be partial');
assert.equal((await pages([{features:zoneFeatures}])).limited,false,'absent count must preserve support for non-paginated responses');
const oldMap={...gateBase,zones:[{...gateBase.zones[0],p:{municipio:"setubal",data_pub_origem:"2020-01-01",classe_2021:"Solo Urbano",categoria_2021:"Espaço Habitacional",designacao_no_plano:"Espaços habitacionais consolidados"}}]};
assert(!env.interpretGate(oldMap,{area:1000}).ok,"old cartography must suspend estimation");
assert.match(env.reportDecision(oldMap).status,/condicionado/,"summary must agree with the date gate");
const recentMap={...oldMap,zones:[{...oldMap.zones[0],p:{...oldMap.zones[0].p,data_pub_origem:"2026-09-30"}}]};
assert(env.interpretGate(recentMap,{area:1000}).ok,"matching reference date must not suspend estimation by itself");

assert(!env.interpretGate({...gateBase,pending:1},{area:1000}).ok);
assert(!env.interpretGate({...gateBase,missing:["REN"]},{area:1000}).ok);
assert(!env.interpretGate({...gateBase,hits:[{d:{label:"REN"},limited:true}]},{area:1000}).ok);
assert(!env.interpretGate({...gateBase,zones:[{...gateBase.zones[0],versionUnique:false}]},{area:1000}).ok);
assert(!env.interpretGate(gateBase,{area:1200}).ok);
assert(!env.interpretGate({...gateBase,point:true},{area:null}).ok);
assert(env.interpretGate({...gateBase,point:true},{area:null},false).ok);
assert(env.interpretGate({...gateBase,missing:["Ortofotografia"]},{area:1000}).ok);
assert.equal(env.reportZoneLabel({classe_2021:"Solo Urbano",categoria_2021:"Espaço Habitacional",designacao_no_plano:"Solo Urbano - Espaços Habitacionais Consolidados — Tipo I"}),"Solo Urbano - Espaços Habitacionais Consolidados — Tipo I");
assert.match(env.reportDecision({...base,pending:1}).status,/Viabilidade não determinada/);
assert.match(env.reportDecision({...base,zones:[{...base.zones[0],versionUnique:false}]}).status,/não determinada/);
assert.match(env.reportNextAction({...base,zones:[{...base.zones[0],versionUnique:false}]}),/classificação/);
assert(!env.interpretGate({...gateBase,totalSources:0},{area:1000}).ok);
assert(!env.interpretGate({...gateBase,classificationPending:true},{area:1000}).ok);
assert.equal(env.reportArithmetic(1e308,1e308,null,'Teste',true),false);
assert.equal(env.interpretRule({rows:[["Construção nova","Regra de não edificação"],["Estacionamento total habitacional","2 lugares/fogo"]],operation:"Construção nova",use:"Habitação",dwellings:4,source:"Teste"}).scenarios.length,0);
assert.equal(env.interpretRule({rows:[["Estacionamento total habitacional","2 lugares/fogo"]],operation:"Construção nova",use:"Habitação",dwellings:1.5,source:"Teste"}).scenarios.length,0);
// Regra que proíbe: só responde «0 m²» para o uso abrangido e, havendo área mínima, só abaixo dela e com área conhecida.
{const ban={usos:["habitacao"],areaMin:20000,texto:"Habitação só em parcela com 20 000 m² ou mais (art. X.º).",admite:"apoios agrícolas"};
 assert.equal(env.prohibition(ban,"Habitação",1200).value,"0 m² · 0 fogos");assert.match(env.prohibition(ban,"Habitação",1200).text,/art\. X\.º.*1.?200 m².*conta a área do prédio.*admite apoios agrícolas\./);
 assert.equal(env.prohibition(ban,"Habitação",20000),null);assert.equal(env.prohibition(ban,"Habitação",null),null);assert.equal(env.prohibition(ban,"Turismo",1200),null);
 assert.equal(env.prohibition({usos:["outro / a definir"],salvo:"ampliação",texto:"T."},"Outro / a definir",0).value,"0 m² · salvo ampliação");assert.equal(env.prohibition({usos:"todos",texto:"T."},"Habitação",10),null);
 assert.equal(env.prohibition({usos:["habitacao"]},"Habitação",10),null);assert.equal(env.prohibition(null,"Habitação",10),null);
 const banned=r.rules.filter(x=>x&&x.proibicao);assert.equal(banned.length,15);
 for(const x of banned){const b=x.proibicao;assert(Array.isArray(b.usos)&&b.usos.length&&b.usos.every(u=>["habitacao","comercio / servicos","industria / logistica","turismo","outro / a definir"].includes(u)),x.id);assert(/art\. \d|arts\. \d/.test(b.texto),x.id);assert(!x.cenario||!b.usos.some(u=>x.cenario.usos.includes(u))||b.areaMin>0,x.id+": cenário e proibição para o mesmo uso");assert(b.areaMin===undefined||b.areaMin>=1000,x.id);}
 for(const [m,re,b] of vm.runInContext("("+html.slice(html.indexOf("const lpHardProhibitions=")+25,html.indexOf("];",html.indexOf("const lpHardProhibitions="))+1)+")",vm.createContext({}))){assert(re instanceof RegExp||typeof re.test==="function",m);assert(/art\. \d|arts\. \d/.test(b.texto),m);}}

const operationCases=["Construção nova","Loteamento","Edificação de impacte relevante / semelhante a loteamento","Ampliação / alteração"];
// 2 900 m² × 100 fogos/ha são 29 fogos exatos. A divisão prévia por 10 000 dava 28,999… em vírgula flutuante.
{
 const density=(rows,area)=>env.interpretRule({rows,notes:["Operações de loteamento habitacional"],scope:"Operações de loteamento",area,use:"Habitação",operation:"Loteamento",source:"Teste",complete:true}).scenarios.filter(x=>x.unit==="fogos").map(x=>x.value);
 assert.equal(density([["Densidade máxima","100 fogos/ha"]],2900).join(),"29");
 // Almada, art. 91.º (quadro conferido no Diário da República): cada densidade tem a sua regra e só há cenário em loteamento.
 for(const [id,index,fogos,pisos] of [["hab-baixa","0,35",25,"2"],["hab-media","0,50",50,"4"],["hab-alta","0,70",60,"6"]]){
   const rule=r.rules.find(x=>x.municipio==="almada"&&x.id===id),get=k=>rule.metrics.find(m=>m[0]===k)?.[1];
   assert.equal(get("Índice de utilização (loteamento)"),index);assert.equal(get("Densidade máxima"),fogos+" fogos/ha");assert.equal(get("Número máximo de pisos"),pisos);
   const run=operation=>env.interpretRule({rows:rule.metrics,notes:[rule.conditions],scope:rule.scope,area:10000,use:"Habitação",operation,source:rule.source,complete:true}).scenarios;
   const lot=run("Loteamento");
   assert.equal(lot.find(x=>x.unit==="fogos")?.value,fogos,id);assert.equal(Math.round(lot.find(x=>x.unit==="m²"&&/Índice/.test(x.label))?.value),Math.round(Number(index.replace(",","."))*10000),id);
   assert.equal(run("Construção nova").length,0,id+": sem cenário em construção avulsa");
 }
 assert(!r.rules.find(x=>x.municipio==="almada"&&x.id==="hab-urbanizavel").aliases.some(a=>/densidade/i.test(a)));
 assert.equal(density([["Densidade máxima","100 fogos/ha"]],2950).join(),"29");
 assert.equal(density([["Densidade","30–100 fogos/ha"]],2900).join(),"29");
}
// A pesquisa por raio só pode referir camadas que existem.
{
 const ids=JSON.parse(html.match(/\(\[("renv"[^\]]*)\]\.includes\(d\.id\)/)[1].replace(/^/,"[")+"]");
 for(const id of ids)assert(new RegExp('["{,]id"?:"'+id+'"').test(html),"Camada inexistente na pesquisa por raio: "+id);
 for(const id of ["flood20","flood100f","flood100c","flood1000"])assert(ids.includes(id),id);
}
let engineCases=0;
for(const rule of r.rules)for(const operation of operationCases){
 const input={rows:rule.metrics||[],notes:[rule.title,rule.conditions],scope:rule.scope,area:2000,use:"Habitação",operation,source:rule.source,complete:true};
 const result=env.interpretRule(input);assert(result.modes.length,rule.id);assert(result.scenarios.every(x=>Number.isFinite(x.value)&&x.value>=0&&x.condition),rule.id);
 assert.equal(env.interpretRule({...input,blocked:true}).scenarios.length,0,rule.id);
 assert.equal(env.interpretRule({...input,complete:false}).scenarios.length,0,rule.id);
 if(operation==="Construção nova")assert(!result.scenarios.some(x=>x.label.startsWith("Construção por ")),rule.id);
 engineCases++;
}
const interpret=(municipio,id,operation,extra={})=>{const rr=r.rules.find(x=>x.municipio===municipio&&x.id===id);assert(rr,municipio+"/"+id);return env.interpretRule({rows:rr.metrics,notes:[rr.title,rr.conditions],scope:rr.scope,area:2000,use:"Habitação",operation,source:rr.source,...extra});};
assert(interpret("alcochete","uc1","Construção nova").modes.includes("Dependente da envolvente"));
assert(interpret("alcochete","uc1","Construção nova").scenarios.length===0);
assert(interpret("loures","colmatar-a","Loteamento").scenarios.some(x=>x.value===1400&&x.unit==="m²"));
assert(interpret("loures","colmatar-a","Construção nova").needs.some(x=>/avulsa/.test(x)));
assert(interpret("sintra","habitacional-2","Construção nova").modes.includes("Dependente da envolvente"));
assert(interpret("oeiras","solo-urbano","Construção nova").modes.includes("Dependente de título"));
assert(interpret("mafra","consolidado","Construção nova").modes.includes("Dependente da subzona"));
assert(interpret("sesimbra","h3","Construção nova",{dwellings:4}).scenarios.some(x=>x.value===6&&x.unit==="lugares"));
// Sesimbra: a CRUS não identifica o subespaço Hx. A ficha lista H1 a H4 sem calcular.
for(const operation of operationCases){const x=interpret("sesimbra","urbano-urbanizavel",operation,{complete:true});assert(x.modes.includes("Dependente da subzona"));assert.equal(x.scenarios.length,0);}
// Palmela: direito do proprietário de 0,43 m²/m² (art. 146.º), distinto de área × índice.
{
 const c=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf('const lpPalmelaOwnerIndex'),html.indexOf('  function lpPalmelaCapacity(')),c);
 assert.match(vm.runInContext('lpPalmelaOwnerText(1000)',c),/ou seja 430 m² nesta área/);
 assert.doesNotMatch(vm.runInContext('lpPalmelaOwnerText(NaN)',c),/ou seja/);
 assert.equal(html.split('lpPalmelaOwnerText(').length-1,4);
}
assert(env.interpretRule({rows:[["Habitação","Interdita"]],area:1000,use:"Habitação",operation:"Construção nova",source:"teste"}).modes.includes("Interdição expressa na referência"));
const cs=(kind,values,verified=true,area=1000,rule=null)=>env.contextScenario({profile:{kind},values,area,rule,verified});
assert.equal(cs("setubal1",{meanHeight:8,maxHeight:11}).value,8);
assert.equal(cs("setubal1",{meanHeight:13,maxHeight:14}).value,12.5);
// The mean and the maximum refer to potentially distinct legally relevant contexts.
assert.equal(cs("setubal1",{meanHeight:10,maxHeight:9}).value,9);
assert.equal(cs("setubal1",{meanHeight:0,maxHeight:9}),null);
assert.equal(cs("setubal2",{maxHeight:30}).value,28);
assert.equal(cs("setubal2",{maxHeight:20},false),null);
assert.equal(cs("palmela",{roadArea:800},true,1000,{index:.5,road:.75}).value,600);
assert.equal(cs("palmela",{roadArea:1100},true,1000,{index:.5,road:.75}),null);
assert.equal(cs("lisboaD",{depth:15},true,140).value,140);
assert.equal(cs("lisboaD",{depth:10},true,120),null);
assert.equal(cs("lisboaMean",{heights:"5; 8; 10; 15; 30"}).value,11);
assert.equal(cs("lisboaMean",{heights:"5; 8"}),null);
assert.equal(cs("sintraModal",{heights:"5; 8; 8; 15; 30"}).value,8);
assert.equal(cs("sintraModal",{heights:"5; 5; 8; 8"}),null);
assert.equal(cs("mafraModal",{heights:"7; 8; 8; 8; 10"}).value,6.5);
assert.equal(cs("cascaisHab",{dominance:"no"}).value,500);
assert.equal(cs("cascaisHab",{dominance:"yes"}),null);
assert.equal(cs("cascaisCentral",{dominance:"no"}).value,550);
assert.equal(cs("sintraLow",{branch:"existing"},true,500).value,160);
assert.equal(cs("sintraLow",{branch:"existing"},true,600),null);
assert.equal(cs("sintraLow",{branch:"granja"},true,6000).value,300);
assert.equal(cs("sintraLow",{branch:"general"}).value,250);
assert(interpret("odivelas","eh1","Edificação de impacte relevante / semelhante a loteamento").scenarios.some(x=>x.value===1600));
assert(!interpret("loures","colmatar-a","Edificação de impacte relevante / semelhante a loteamento").scenarios.some(x=>x.label.startsWith("Construção por ")));
assert(interpret("almada","hab-urbanizavel","Loteamento",{target:1000}).scenarios.some(x=>x.label.startsWith("Cedência")&&x.value===300));
assert(interpret("odivelas","verde","Ampliação / alteração",{existing:200}).scenarios.some(x=>x.label.startsWith("Ampliação")&&x.value===20));
const buildings=env.surroundingBuildings({elements:[{type:"way",id:12,center:{lat:38.5,lon:-9},tags:{building:"yes",height:"12.5 m","building:levels":"4"}},{type:"way",id:13,center:{lat:38.5002,lon:-9},tags:{building:"yes","building:levels":"3"}},{type:"way",id:14,center:{lat:38.5003,lon:-9},tags:{building:"yes",height:"unknown"}}]},[-9,38.5]);
assert.equal(buildings[0].height,12.5);assert.equal(buildings[1].height,null);assert.equal(buildings[1].levels,3);assert.equal(buildings[2].height,null);

// Manual legal checks against the saved official CRUS designations and real municipal records.
const review=read('data/aml-interpretation-review.json');
assert.equal(new Set(review.municipalities.map(x=>x.municipio)).size,18);
for(const entry of review.municipalities){
 const mu=c.municipalities.find(x=>x.municipio===entry.municipio);
 assert(mu?.rows.some(x=>x.designacao===entry.designation),entry.municipio);
 assert.match(entry.source,/^https:\/\//);
 assert(entry.article&&entry.manual);
}
const pSet=(d)=>({municipio:"setubal",designacao_no_plano:d});
const operation=(d,op="Loteamento",use="Habitação")=>env.setubalOperation(pSet(d),1000,use,op);
assert.equal(operation("Solo Urbano - Espaços Habitacionais a Consolidar -Tipo I").value,500);
assert.equal(operation("Solo Urbano - Espaços Habitacionais a Consolidar — Tipo II","Edificação de impacte relevante / semelhante a loteamento").value,1500);
assert.equal(operation("Solo Urbano - Espaços Habitacionais a Consolidar — Tipo I","Construção nova"),null);
assert.equal(operation("Solo Urbano - Espaços Habitacionais Consolidados — Tipo I"),null);
assert.equal(operation("Solo Urbano - Espaços Centrais a Consolidar").value,1500);
assert.equal(operation("Solo Urbano - Espaços de Atividades Económicas - Espaços de Atividades Industriais a Consolidar","Loteamento","Indústria / logística").extra[0][1],800);
assert.equal(operation("Solo Urbano - Espaços de Atividades Económicas - Espaços de Atividades Industriais a Consolidar"),null);
assert.equal(cs("mafraConsolidado",{level:"2"},true,null).value,9.5);
assert.equal(cs("mafraConsolidado",{level:"2"},true,null).extra[0][1],3);
assert.equal(env.contextScenario({profile:{kind:"alcocheteUC",cap:3},values:{neighborFloors:4},verified:true,area:null}).value,3);
assert.equal(env.contextScenario({profile:{kind:"alcocheteUC",cap:4},values:{neighborFloors:2},verified:true,area:null}).value,2);
assert(interpret("loures","colmatar-a","Loteamento").scenarios.some(x=>x.value===1400&&/não apenas habitação/.test(x.condition)));
assert(interpret("moita","habitacional-2","Loteamento").scenarios.some(x=>x.value===13&&/10–13 fogos/.test(x.condition)));
{
  // Documentos associados a contornos, sem alimentar limites de capacidade.
  const rows=read("data/palmela-loteamentos-sig.json").records;
  // Processo L-3/90, 17 lotes do SIG em 16/12/2026, coordenadas EPSG:4326 com sete decimais.
  const table175=vm.runInContext("lpTable175",env),parent175=rows.find(p=>p.numalvara==="175");
  const parts175=Object.entries(table175).map(([id,[lot,,parts]])=>[Number(id),lot,parts]).sort((a,b)=>a[1]-b[1]);
  assert.equal(createHash("sha256").update(JSON.stringify(parts175)).digest("hex"),"14789e6889ad1b4e18fc82c9e89fea66d922d8302d453d5396f6042eec54b22a");
  const acts175=[[],[2],[2],[14],[9],[1,11],[],[7],[6],[13],[3],[4],[8],[],[10,12,15],[5],[]];
  for(const [objectid,n,parts] of parts175){
    const p={objectid,n_lote:String(n),n_processo:"L-3/90",id_lote:"L-3/90_"+n};
    const polygons=parts.map(ring=>[[...ring,ring[0]]]);
    const lot={properties:p,geometry:parts.length===1?{type:"Polygon",coordinates:polygons[0]}:{type:"MultiPolygon",coordinates:polygons}};
    const lots={d:{id:"plotes",scope:"lot"},features:[lot]};
    const op={d:{id:"plot",scope:"operation"},features:[{properties:parent175},{properties:{objectid:654,nprocesso:"L-12/89",sitproc:"Informação não disponível"}}],covering:[1285,654]};
    const sample={...base,municipalities:["palmela"],hits:[lots,op],exactLot:{properties:p,d:lots.d}};
    const ref=env.lpLotQuestion(sample);
    assert.equal(ref.number,n);
    assert.deepEqual(Array.from(ref.docs,d=>d[1].split('175_')[1]),[...acts175[n-1].map(i=>'alt'+i+'.pdf#page=1'),...(n===5?['alt9_adit.pdf#page=1']:[])]);
    const gaps=env.lpSelectionGaps(sample);
    assert.equal(gaps.filter(g=>g.message.includes("L-12/89")).length,1);
    assert.equal(gaps.filter(g=>g.message.includes("Alvará 175")).length,1);
    assert.equal(env.lpLotDocument(sample),null);
    assert.equal(env.reportDecision(sample).status,"Viabilidade não determinada");
    for(const delta of [{pending:1},{lotCheck:{blocked:true}},{hits:[lots,{...op,limited:true}]},{hits:[lots,{...op,covering:[654]}]}])assert.equal(env.lpLotQuestion({...sample,...delta}),null);
    assert.equal(env.lpReference175(lot,{...parent175,alteracoes:16},sample),null);
    assert.equal(env.lpReference175({...lot,properties:{...p,id_lote:"L-3/90_0"}},parent175,sample),null);
    polygons.at(-1)[0][1]=[0,0];assert.equal(env.lpLotQuestion(sample),null);
  }
  // Alvará 079, quadro municipal de 03/02/2026. Não corrigir os 300 m² do total por repartição.
  const table=vm.runInContext("lpTable079",env),areas=[451,452.30,451,360.60,303.80,391.50,377,374,433.50,481,396,521.40,467.50,586.50,2295.24];
  assert.equal(areas.reduce((s,n)=>s+Math.round(n*100),0),864234-30000);
  const a=rows.find(p=>p.numalvara==="079");
  assert.deepEqual(Object.values(table).map(v=>v[0]).sort((a,b)=>a-b),areas.map((_,i)=>i+1));
  // Controlo independente da camada municipal GestaoUrbanistica/MapServer/3 em 16/12/2026.
  // n_processo='L-3/80', saída EPSG:4326, anel aberto, sete casas decimais.
  const sourceRows=Object.entries(table).map(([id,[lot,,ring]])=>[Number(id),lot,ring]).sort((a,b)=>a[1]-b[1]);
  assert.equal(createHash("sha256").update(JSON.stringify(sourceRows)).digest("hex"),"f4fa24a4f5bac27bb49b6b5e6e0da6c1cf1ce153124489ad54fe7121933ea97f");
  for(const [objectid,[n,area,ring]] of Object.entries(table)){
    const p={objectid:+objectid,n_lote:String(n),n_processo:a.nprocesso,id_lote:a.nprocesso+"_"+n,area_lote:0,a_brt_cons:0};
    const lot={properties:p,geometry:{type:"Polygon",coordinates:[[...ring,ring[0]]]}};
    const lots={d:{id:"plotes",scope:"lot"},features:[lot]};
    const op={d:{id:"plot",scope:"operation"},features:[{properties:a}],covering:[a.objectid]};
    const sample={...base,municipalities:["palmela"],hits:[lots,op],exactLot:{properties:p,d:lots.d}};
    const r=env.lpLotQuestion(sample);
    assert(r.lot079);assert.equal(r.number,n);assert.equal(r.area,areas[n-1]);assert.equal(area,r.area);
    assert(!env.lpLotDocument(sample));
    const gate=env.interpretGate({...gateBase,total:area,hits:sample.hits,exactLot:sample.exactLot},{area});
    assert(!gate.ok&&gate.reasons.includes("Regime específico ou condicionante por resolver."));
    assert.equal(env.lpSelectionGaps(sample).length,0);
    assert.match(env.reportDecision(sample).status,/não determinada/);
    if(n===11)assert.match(r.text,/150 m².*23 m².*T4.*T3.*90 m²/);
    if(n===7)assert.match(r.text,/180 m².*2 pisos.*60 m² de cave/);
    if(n===15)assert.match(r.text,/356 m².*15 m².*371 m²/);
    for(const changes of [{exactLot:null},{pending:1},{lotCheck:{blocked:true}},{hits:[lots,{...op,covering:[]}]},
      {hits:[lots,{...op,features:[...op.features,{properties:{sitproc:"Desfavorável/Indeferido"}}]}]},
      {hits:[{...lots,features:[lot,lot]},op]},{hits:[lots,{...op,limited:true}]},{hits:[lots,{...op,features:[{properties:{...a,alteracoes:4}}]}]}])
      assert.equal(env.lpLotQuestion({...sample,...changes}),null);
    p.n_fogos=2;assert.equal(env.lpLotQuestion(sample),null);delete p.n_fogos;
    lot.geometry.coordinates[0][1]=[0,0];assert.equal(env.lpLotQuestion(sample),null);
  }
  const contours=vm.runInContext("lpLotContours",env);
  for(const [id,n,process,permit] of [[17,"6","L-19/84","125"],[23,"7","L-19/84","125"],[22,"1","L-19/84","125"],
     [3966,"32","L-23/97","252"],[6175,"35","L-23/97","252"],[6235,"11","L-49/82","176"],[11835,"11A","L-49/82","176"],[6838,"6","L-009/94","204"]]){
    const p={objectid:id,n_lote:n,n_processo:process,id_lote:process+"_"+n};
    const a=rows.find(p=>p.numalvara===permit);
    const lot={properties:p,geometry:{type:"Polygon",coordinates:[[...contours[id],contours[id][0]]]}};
    const lots={d:{id:"plotes",scope:"lot"},features:[lot]};
    const operations={d:{id:"plot",scope:"operation"},features:[{properties:a}],covering:[a.objectid]};
    const sample={...base,municipalities:["palmela"],hits:[lots,operations],exactLot:{properties:p,d:lots.d}};
    assert.match(env.lpLotQuestion(sample).message,new RegExp("Alvará "+permit+" · lote "+n+" ·"));
    if(permit==="252"){
      const issue=env.lpLotQuestion(sample);
      assert(issue.link[1].endsWith(n==="32"?"252_alt3.pdf":"252_alt1.pdf"));
      assert.equal(issue.message.includes("235,72"),n==="35");
      assert.equal(env.lpSelectionGaps(sample).filter(x=>x.message.includes("falta confirmar a 2.ª")).length,1);
      const badLot=props=>({...sample,hits:[{...lots,features:[{...lot,properties:{...p,...props}}]},operations]});
      for(const props of [{n_lote:n==="32"?"35":"32"},{lpPermitConflict:true},{a_brt_cons:200}])assert.equal(env.lpLotQuestion(badLot(props)),null);
      assert.equal(env.lpLotQuestion({...sample,hits:[lots,{...operations,features:[...operations.features,{properties:{}}]}]}),null);
      const overlap={properties:{objectid:378,nprocesso:"L-16/95",sitproc:"Informação não disponível"}};
      const mixed={...sample,hits:[lots,{...operations,features:[...operations.features,overlap]}],lotCheck:{blocked:true}};
      const gaps=env.lpSelectionGaps(mixed);
      assert(gaps.find(x=>x.related)?.related[1].endsWith(n==="32"?"252_alt3.pdf":"252_alt1.pdf"));
      assert(!JSON.stringify(gaps).includes("235,72"));
      assert(gaps.some(g=>g.message.includes("L-16/95")));
      assert(gaps.some(g=>g.message.includes("falta confirmar a 2.ª")));
      overlap.properties.docalvara=a.docalvara;
      assert.equal(env.lpLotQuestion(mixed),null);
      delete overlap.properties.docalvara;
      overlap.properties.sitproc="Emissão de Alvará";
      assert.equal(env.lpLotQuestion(mixed),null);
    }
    if(permit==="125"){
      const issue=env.lpLotQuestion(sample);
      assert(issue.check125);
      assert(issue.message.includes({"1":"347 m²","6":"2 883,60 m²","7":"804 m²"}[n]));
      assert.equal(issue.link[1].split('/').at(-1),n==="1"?"alvara_125_alt1.pdf":"alvara_125_adt1.pdf");
      assert.match(env.reportDecision(sample).status,/não determinada/);
      assert.equal(env.lpSelectionGaps(sample).filter(x=>x.message.includes("páginas 2 e 3")).length,1);
      assert(!env.lpIncomplete125({...a,nprocesso:"L-19/85"}));
    }
    assert.equal(env.lpLotQuestion({...sample,exactLot:null}),null);
    assert.equal(env.lpLotQuestion({...sample,lotCheck:{mismatch:true}}),null);
    assert.equal(env.lpLotQuestion({...sample,hits:[lots,{...operations,covering:[]}]}),null);
    assert.equal(env.lpLotQuestion({...sample,hits:[lots,{...operations,limited:true}]}),null);
    assert.equal(env.lpLotQuestion({...sample,hits:[lots,{...operations,features:[{properties:{...a,alteracoes:99}}]}]}),null);
    lot.geometry.coordinates[0][1]=[0,0];
    assert.equal(env.lpLotQuestion(sample),null);
  }
}
const realPalmela=read("data/palmela-loteamentos-sig.json").records.find(x=>x.objectid===1214);
assert.equal(realPalmela.nprocesso,"L-30/01");assert.equal(realPalmela.numalvara,"247");
const realPlanDocs=[realPalmela.plantasintesepdf,realPalmela.plantasintesedwf].map(url=>({type:"plan",url}));
assert.deepEqual(realPlanDocs.map(x=>env.permitPlanVersion(x.url)).sort(),[3,4]);
assert.match(env.permitPlanWarning(realPlanDocs,realPalmela.alteracoes),/aditamentos distintos \(3, 4\)/);
assert.match(env.permitPlanWarning([realPlanDocs[0]],realPalmela.alteracoes),/última versão/);
const realSeixal=read("data/seixal-loteamentos-sig.json").records.find(x=>x.objectid===4233);
assert.equal(realSeixal.alvara,"4/81;10/24");
const realSeixalRow=inventory.find(x=>x.municipio==="seixal"&&x.process==="95A73");
assert(realSeixalRow);assert(!env.inventoryExact(inventory,"seixal","","4/81").some(x=>x.id===realSeixalRow.id));
assert(env.inventoryExact(inventory,"seixal","95A73","").some(x=>x.id===realSeixalRow.id));
assert(realSeixalRow.links.some(x=>/Ficha oficial do objeto SIG/.test(x.label)));
assert(realSeixalRow.links.some(x=>x.url==='https://www.cm-seixal.pt/sites/default/files/documents/aviso_aditamento_10_2024.pdf#page=1'));
assert.match(realSeixalRow.note,/2.º aditamento ao alvará 4\/1981/);
const joinStart=html.indexOf('function lpJoinPalmelaLots(');
const joinEnd=html.indexOf('function hitRow(',joinStart);
assert(joinStart>0&&joinEnd>joinStart);
vm.runInContext(html.slice(joinStart,joinEnd),env);
vm.runInContext(html.slice(html.indexOf('function lpRingPosition('),html.indexOf('function lpOgcMatchedCount(')),env);
{
 // Lotes de Palmela: valores lidos no alvará, com a vigência a decidir a ressalva.
 const a=html.indexOf('const lpPalmelaAlv={'),b=html.indexOf('function lpPalmelaLotNode(',a);assert(a>0&&b>a,'Leitura dos lotes de Palmela em falta');
 if(vm.runInContext('typeof lpPalmelaLotRead',env)!=='function')vm.runInContext(html.slice(a,b),env);
 vm.runInContext('this.lpPalmelaLotRead=lpPalmelaLotRead;',env);
 const real=JSON.parse(fs.readFileSync('data/palmela-lotes-parametros.json','utf8')).lotes;
 const lotes={A_1:{alvara:'209',lote:'1',area:300,abc:120.5,pisos:2,cave:true,fogos:1,estac:2,uso:['habitação unifamiliar'],estado:'conferido',vigencia:'sem alterações publicadas no geoportal'},
  A_2:{alvara:'089',lote:'2',area:300,fogos:0,estado:'conferido',vigencia:'valores do alvará base; o alvará tem 9 alteração(ões) por aplicar: confirmar versão em vigor',porConfirmar:true},
  A_3:{alvara:'010',lote:'3',area:250,abc:90,pisos:83,estado:'OCR duvidoso',vigencia:'alteração lida e aplicada'}};
 const read=id=>env.lpPalmelaLotRead({id_lote:id},lotes);
 assert.equal(env.lpPalmelaLotRead({id_lote:'A_1'},null),null);assert.equal(env.lpPalmelaLotRead({},lotes),null);
 const firm=read('A_1');assert.equal(firm.firm,true);assert(/alvará n\.º 209/.test(firm.note)&&!/Confirmar no alvará em vigor/.test(firm.note));
 assert.deepEqual(JSON.parse(JSON.stringify(firm.rows.map(r=>r[1]))),['300 m²','120,5 m²','2 + cave','1','2 lugares · não substitui a regra do PDM','habitação unifamiliar']);
 // Só a vigência firme com área de construção lida passa a capacidade do lote.
 assert.equal(firm.cap,true);assert.equal(firm.rows[1][0],'Área de construção máxima');assert.match(firm.line,/Área de construção máxima: 120,5 m²/);
 const pending=read('A_2');assert.equal(pending.firm,false);assert.equal(pending.cap,false);assert(/Confirmar no alvará em vigor: valores do alvará base; o alvará tem 9/.test(pending.note));
 assert.deepEqual(JSON.parse(JSON.stringify(pending.rows)),[['Área do lote no alvará','300 m²'],['Área de construção','não lido'],['Pisos','não lido'],['Fogos','0']]);
 const doubt=read('A_3');assert.equal(doubt.firm,false);assert.equal(doubt.cap,false);assert.equal(doubt.rows[1][0],'Área de construção');assert(/leitura do documento é duvidosa/.test(doubt.note));assert.equal(doubt.rows[2][1],'não lido');
 const none=read('Z_9');assert(none.missing&&!none.rows.length&&/art\. 160\.º, n\.º 2, alínea c\)/.test(none.note));
 let firmCount=0;for(const id of Object.keys(real)){const v=env.lpPalmelaLotRead({id_lote:id},real);assert(v&&!v.missing&&v.rows.length>=4&&!v.rows.some(r=>/^0 m²|NaN|undefined|null/.test(r[1])),id);firmCount+=v.firm;}
 assert(firmCount>2500&&firmCount<Object.keys(real).length,'Vigência dos lotes de Palmela inesperada: '+firmCount);
}
{
 const shell=[[0,0],[6,0],[6,6],[0,6],[0,0]],hole=[[2,2],[4,2],[4,4],[2,4],[2,2]];
 const parcel={type:'Polygon',coordinates:[shell,hole]};
 const test=(coordinates,hit,limited=false,geometry=parcel,type='LineString')=>{
   const res=env.lpLineContacts({features:[{geometry:{type,coordinates}}]},geometry,[0,0,6,6]);
   assert.equal(res.features.length,hit?1:0,JSON.stringify(coordinates));
   assert.equal(res.limited,limited);
 };
 test([[-1,3],[7,3]],true);
 test([[-1,1],[1,-1]],true);
 test([[-1,0],[7,0]],true);
 test([[-1,1,2],[0,1,2]],true);
 test([[1,1],[1,5]],true);
 test([[2.5,3],[3.5,3]],false);
 test([[2.5,3],[4,3]],true);
 test([[-1,0.5],[0.5,-1]],false);
 test([[[7,7],[8,8]],[[1,1],[3,1]]],true,false,{type:'MultiPolygon',coordinates:[parcel.coordinates]},'MultiLineString');
 test([[1,1],[1,1]],false,true);
 test([[[1,1],[3,1]],[]],true,true,parcel,'MultiLineString');
 test([[1,1],[null,1]],false,true);
 test(shell,false,true,parcel,'Polygon');
 const point={type:'Point',coordinates:[3,3]};
 test([[2,2],[4,4]],true,false,point);
 test([[2,2.000001],[4,4.000001]],false,false,point);
}
const palmelaLot={objectid:2954,n_processo:'L-030/01',n_lote:'58',id_lote:'L-030/01_58',area_lote:0,a_brt_cons:0,n_pisos_ac:0};
const palmelaPermit={objectid:1214,nprocesso:'L-30/01',numalvara:'247',alteracoes:'4'};
const lotNote=(diff={},parent={},duplicate=false)=>{
 const first={properties:{...palmelaPermit,...parent}};
 const [lot]=env.lpJoinPalmelaLots([{properties:{...palmelaLot,...diff}}],duplicate?[first,first]:[first]);
 return env.lp247Evidence({...lot,d:{id:'plotes'}});
};
assert.match(lotNote().text,/27,45 m²/);
for(const change of [{objectid:7226},{n_processo:'L-0030/01'},{n_lote:'69'},{id_lote:'L-030/01_69'},{numalvara:'248'},{lpPermitConflict:true}]){
 assert.equal(lotNote(change),null);
}
for(const change of [{objectid:1213},{nprocesso:'L-31/01'},{numalvara:'248'},{alteracoes:'5'}]){
 assert.equal(lotNote({},change),null);
}
assert.equal(lotNote({},{},true),null);
const outline={type:'Polygon',coordinates:[[[0,0],[4,0],[4,4],[0,4],[0,0]],[[1,1],[1,2],[2,2],[2,1],[1,1]]]};
function verifyPoint(lng,lat){
 const [joined]=env.lpJoinPalmelaLots([{properties:palmelaLot,geometry:outline}],[{properties:palmelaPermit,geometry:outline}],{lng,lat});
 return env.lp247Evidence({...joined,d:{id:'plotes'}});
}
assert(verifyPoint(3,3));
for(const [x,y] of [[0,0],[4,1],[1,1.5],[1.5,1.5],[5,4]])assert.equal(verifyPoint(x,y),null);
assert(env.lpGeometryCovers(outline,4,1),'Boundary must remain visible as a candidate');
assert(!env.lpFields(palmelaLot).some(([k])=>/Área do lote|Área de construção|pisos/.test(k)));
assert(env.lpFields({...palmelaLot,area_lote:712}).some(([k])=>k==='Área do lote'));
assert(env.lpFields({area_lote:741,n_pisos_ab:0}).some(([k])=>k==='N.º de pisos abaixo da cota'));
const current={OBJECTID:4233,id_lot:'95A73',alvara:'4/81;10/24'};
const attachments=(changes={},id='slot')=>{
 const pr={...current,...changes};
 return env.lpInventoryForFeature(inventory,'seixal',pr,{id},Object.fromEntries(env.lpFields(pr))).filter(r=>r.documented);
};
assert.equal(attachments().length,1);
for(const change of [{OBJECTID:0},{OBJECTID:null},{OBJECTID:4228},{id_lot:null},{id_lot:'30A82',nprocesso:'95A73'},
 {nprocesso:'outro'},{alvara:'4/81'},{alvara:null},{alvara:'8/88',numalvara:current.alvara},{lpPermitConflict:true}]){
 assert.equal(attachments(change).length,0,JSON.stringify(change));
}
assert.equal(attachments({},'sue').length,0);
{
 const records=read("data/seixal-loteamentos-sig.json").records;
 const missing=properties=>env.lpSeixalMissing({features:[{properties}]});
 for(const r of records){
   const properties={OBJECTID:r.objectid,id_lot:r.processo,alvara:r.alvara,ADITAM_ALVARA:r.aditamentos};
   const gap=missing(properties);
   assert(gap?.message.includes(r.processo),r.processo);
   assert.equal(new URL(gap.link[1]).hostname,"servicosonline.cm-seixal.pt");
   if(!r.alvara||/^(?:duvida|s\/alvará|certidão)$/i.test(r.alvara)){
     assert(!Object.fromEntries(env.lpFields(properties))["Alvará n.º"]);
     assert.match(gap.message,/não identifica.*planta de síntese.*alterações/);
   }
 }
 const doc={id_lot:"SIMULADO",alvara:"8/88",docalvara:"https://example.org/titulo.pdf"};
 assert.match(missing(doc).message,/Sem ligação no mapa à planta/);
 assert.equal(missing({...doc,plantasintesepdf:"https://example.org/planta.pdf"}),null);
 assert.equal(missing({}),null);
}

const out=[];let designationCases=0;
const descendants=(node)=>node?[node,...(node.children||[]).flatMap(descendants)]:[];
for(const mu of c.municipalities){
 let matched=0,unmatched=[],context=0,interpreted=0;
 for(const row of mu.rows){
  const p={municipio:mu.municipio,designacao_no_plano:row.designacao,categoria_2021:row.categoria,classe_2021:row.classe,data_pub_origem:row.dataPubOrigem};
  let ruleInput=null;
  if(env.additional.has(mu.municipio)){const matches=env.matchAdditional(r,mu.municipio,[row.designacao,row.categoria],row.classe);assert.deepEqual(Array.from(matches,x=>x.id).sort(),[...(row.newRuleMatches||[])].sort(),mu.municipio+' '+row.designacao);if(matches.length===1){matched++;const rr=matches[0];ruleInput={rows:rr.metrics||[],notes:[rr.title,rr.conditions,row.designacao,row.categoria],scope:rr.scope,source:rr.source};if(rr.coverageKind==='enquadramento_sem_indice')context++;}else unmatched.push({designation:row.designacao,category:row.categoria,date:row.dataPubOrigem});}
  else {let n=env.testRule(p,undefined);let flat=n?JSON.stringify(n):'';if(flat.includes('lp-rule-ref')){matched++;const nodes=descendants(n),metrics=nodes.filter(x=>x.kind==="lp-metric").map(x=>[x.children[0]?.textContent,x.children[1]?.textContent]).filter(x=>x[0]&&x[1]!==undefined);ruleInput={rows:metrics,notes:[row.designacao,row.categoria,...nodes.filter(x=>["lp-note","lp-rule-alert","lp-rule-context"].includes(x.kind)).map(x=>x.textContent)],source:nodes.filter(x=>x.kind==="lp-rule-ref").map(x=>x.textContent).join("; ")};if(flat.includes('lp-rule-context'))context++;}else unmatched.push({designation:row.designacao,category:row.categoria,date:row.dataPubOrigem,reason:flat.includes('lp-rule-alert')?'alert only':'no rule'});}
  const gap=env.lpZoneGap({p});
  assert.equal(!!gap,!ruleInput,mu.municipio+' · '+row.designacao+' · rever aviso e correspondência');
  if(gap){
    const sample={...base,zones:[{p}],total:1500,municipalities:[mu.municipio]};
    assert.equal(new URL(gap.link[1]).protocol,'https:');
    assert(env.lpSelectionGaps(sample).some(g=>g.message===gap.message));
    assert.match(env.reportDecision(sample).status,/não determinada/);
    assert(env.interpretGate(sample).reasons.includes('Regra aplicável por identificar na planta municipal.'));
  }
  for(const operation of operationCases){const result=env.interpretRule({...ruleInput,rows:ruleInput?.rows||[],notes:ruleInput?.notes||[],area:1500,use:"Habitação",operation,complete:true});assert(result.modes.length,mu.municipio+" "+row.designacao);assert(result.scenarios.every(x=>Number.isFinite(x.value)&&x.condition));if(!ruleInput)assert.equal(result.scenarios.length,0);designationCases++;}
  if(ruleInput)interpreted++;
 }
 out.push({municipio:mu.municipio,observed:mu.rows.length,matched,interpreted,contextOnly:context,partial:!mu.completePages,unmatched});
}
// Cartografia própria: índice, quadrículas e regras de reserva e corrida.
{
 const base='data/cartografia/',indice=read(base+'indice.json');
 const expected=JSON.stringify(indice,null,1)+'\n';
 assert.equal(fs.readFileSync(base+'indice.json','utf8'),expected);
 let bytes=0;
 for(const [fonte,m] of Object.entries(indice)){
  const manifest=Object.values(read(base+m.c+'/manifest.json')).find(x=>x.fonte===fonte),index=read(base+m.c+'/'+m.s+'/index.json'),have=new Set(index.calc);
  assert.equal(manifest.fonte,fonte);assert.equal(manifest.recolhido,m.data);assert.ok(['reserva','corrida'].includes(m.modo));
  const fids=new Set();
  for(const key of index.calc){
   const file=base+m.c+'/'+m.s+'/calc/'+key+'.geojson',size=fs.statSync(file).size;bytes+=size;
   for(const f of read(file).features)fids.add(f.properties._fid);
   assert.ok(size<50e6,fonte+' '+key);
   // Uma quadrícula subdividida nunca coexiste com a quadrícula-mãe.
   let [n,x,y]=key.split('_').map(Number);
   while(n>0){n--;x=Math.floor(x/2);y=Math.floor(y/2);assert.ok(!have.has(n+'_'+x+'_'+y),fonte+' '+key);}
  }
  // A cópia tem todos os elementos da fonte. Uma camada com registos sem geometria fica só no oficial.
  assert.equal(fids.size,manifest.elementos,fonte);
 }
 assert.ok(bytes<400e6,'cartografia própria acima do orçamento');
 assert.ok(!Object.keys(indice).some(k=>/SIG\/MapServer\/298$|MapServer\/298$/.test(k)&&/montijo/.test(k)),'mcult só no oficial');
 const calls=[];
 const c=vm.createContext({amlNorm:env.amlNorm,console:{warn(){}},setTimeout:(f,ms,...a)=>setTimeout(f,ms/50,...a),clearTimeout,Promise,Symbol,
  get:async(url)=>{calls.push(url);return read(url);},setStatus(){}});
 const cut=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
 vm.runInContext(cut('  function lpRingPosition(','  // A margem recupera candidatos')+cut(' const lpMirrorBase=',' async function arcFeatures(')+';globalThis.api={lpMirrorRead,lpMirrorKeys,lpArcSource,lpMirrorLine,lpMirrorLog,lpMirrorDiverged,lpBoxTouches,lpOgcSource};',c);
 const augiUrl='https://infogeo.dgterritorio.gov.pt/arcgis/rest/services/Hosted/dgt_augi/FeatureServer',augi=indice[augiUrl+'/0'];
 assert.equal(augi.modo,'reserva');
 // Ponto interior de uma AUGI da cópia (Quinta de São João das Areias, Loures) e ponto sem AUGI (Baixa de Lisboa).
 const tile=read(base+'nacional-dgt/augi/calc/0_-228_969.geojson'),sample=tile.features.find(f=>f.properties.nome==='QUINTA DE SÃO JOÃO DAS AREIAS 1');
 const ring=sample.geometry.coordinates[0],cx=ring.reduce((s,p)=>s+p[0],0)/ring.length,cy=ring.reduce((s,p)=>s+p[1],0)/ring.length;
 const inside=await c.api.lpMirrorRead(augi,cx+','+cy,'esriGeometryPoint');
 assert.ok(inside.features.some(f=>f.properties.nome===sample.properties.nome&&!('_fid' in f.properties)));
 assert.equal((await c.api.lpMirrorRead(augi,'-9.1393,38.7103','esriGeometryPoint')).features.length,0);
 // Um elemento cortado por várias quadrículas volta inteiro e uma só vez.
 const fire=indice['https://geoweb1.cm-loures.pt/arcgis/rest/services/Publica/PDM_Condicionantes_2025_WMS/MapServer/106'];
 assert.equal(fire.modo,'corrida');
 const wide=await c.api.lpMirrorRead(fire,'-9.125,38.86,-9.075,38.9','esriGeometryEnvelope');
 const ids=wide.features.map(f=>f.properties.OBJECTID);
 assert.ok(ids.length>10&&new Set(ids).size===ids.length);
 assert.ok(wide.features.some(f=>f.geometry.type==='MultiPolygon'));
 const sq={type:'Polygon',coordinates:[[[0,0],[2,0],[2,2],[0,2],[0,0]]]};
 assert.equal(c.api.lpBoxTouches(sq,[3,3,4,4]),false);
 assert.equal(c.api.lpBoxTouches(sq,[.5,.5,1,1]),true);
 assert.equal(c.api.lpBoxTouches(sq,[1.5,1.5,3,3]),true);
 assert.equal(c.api.lpBoxTouches(sq,[-1,-1,3,3]),true);
 await assert.rejects(c.api.lpMirrorRead(fire,'-9.5,38.4,-8.6,39.1','esriGeometryEnvelope'),/demasiado grande/);
 // Cópia nacional recortada à AML: fora do recorte (leste do Montijo, Alentejo) não responde.
 assert.deepEqual(augi.area,[-9.55,38.35,-8.55,39.1]);
 await assert.rejects(c.api.lpMirrorRead(augi,'-8.52,38.75','esriGeometryPoint'),/Fora da área/);
 await assert.rejects(c.api.lpMirrorRead(augi,'-8.6,38.7,-8.5,38.8','esriGeometryEnvelope'),/Fora da área/);
 // Reserva: o oficial que responde por inteiro prevalece; se falhar ou vier parcial, serve a cópia.
 const s={d:{id:'augiDgt',url:augiUrl}},pt=cx+','+cy,fc=features=>({type:'FeatureCollection',features});
 assert.equal((await c.api.lpArcSource(s,0,async()=>fc([]),pt,'esriGeometryPoint')).lpMirror,undefined);
 assert.equal((await c.api.lpArcSource(s,0,async()=>{throw Error('certificado');},pt,'esriGeometryPoint')).lpMirror?.s,augi.s);
 assert.equal((await c.api.lpArcSource(s,0,async()=>({...fc([]),exceededTransferLimit:true}),pt,'esriGeometryPoint')).lpMirror?.s,augi.s);
 await assert.rejects(c.api.lpArcSource(s,9,async()=>{throw Error('sem cópia');},pt,'esriGeometryPoint'),/sem cópia/);
 await assert.rejects(c.api.lpArcSource({d:{...s.d,where:"x=1 OR y=2"}},0,async()=>{throw Error('filtro');},pt,'esriGeometryPoint'),/filtro/);
 // O filtro do serviço repete-se sobre a cópia; um campo que a cópia não tenha deixa a camada sem cópia.
 const filtered=w=>c.api.lpArcSource({d:{...s.d,where:w}},0,async()=>{throw Error('oficial');},pt,'esriGeometryPoint');
 assert.equal((await filtered("municipio = 'Loures'")).features.length,inside.features.length);
 assert.equal((await filtered("municipio <> 'Loures'")).features.length,0);
 await assert.rejects(filtered("MUNICIPIO = 'Loures'"),/oficial/);
 // Seixal: várias camadas do serviço partilham os mesmos elementos, distinguidos pelo título (TI).
 const sx='https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_TERRITORIO_INTER/MapServer',ren=indice[sx+'/641'];
 assert.equal(ren.s,indice[sx+'/643'].s);
 const sbox='-9.12,38.6,-9.09,38.63',failing=async()=>{throw Error('oficial');};
 const titled=await c.api.lpArcSource({d:{id:'sren',url:sx,arcTitle:'Reserva Ecológica Nacional'}},641,failing,sbox,'esriGeometryEnvelope');
 const ranTitled=await c.api.lpArcSource({d:{id:'sran',url:sx,arcTitle:'Reserva Agrícola Nacional'}},643,failing,sbox,'esriGeometryEnvelope');
 assert.ok(titled.features.length&&ranTitled.features.every(f=>f.properties.TI==='Reserva Agrícola Nacional'));
 assert.ok(titled.features.every(f=>f.properties.TI==='Reserva Ecológica Nacional'));
 // Prazos encurtados 50 vezes neste teste: corrida 30 ms, reserva 80 ms.
 // Reserva com o oficial lento: serve a cópia e a confirmação chega depois.
 const slow=(v,ms=120)=>()=>new Promise(r=>setTimeout(r,ms,v));
 const late=await c.api.lpArcSource(s,0,slow(fc(inside.features.map(f=>({...f})))),pt,'esriGeometryPoint');
 assert.equal(late.lpMirror?.s,augi.s);assert.equal(await late.lpConfirm,true);
 const lateDiff=await c.api.lpArcSource({d:{id:'forestDgt',url:'https://infogeo.dgterritorio.gov.pt/arcgis/rest/services/Hosted/Regime_florestal/FeatureServer'}},1562,slow(fc([{geometry:{type:'Polygon'},properties:{fid:1}}])),'-9.1393,38.7103','esriGeometryPoint');
 assert.equal(lateDiff.features.length,0);assert.equal(await lateDiff.lpConfirm,false);
 assert.equal(c.api.lpMirrorLog.length,1);
 // Corrida: o oficial que responde dentro do prazo prevalece e confirma a cópia; se demorar ou falhar, serve a cópia.
 const ls={d:{id:'loFire',url:'https://geoweb1.cm-loures.pt/arcgis/rest/services/Publica/PDM_Condicionantes_2025_WMS/MapServer'}},lp='-9.1,38.88';
 const here=(await c.api.lpMirrorRead(fire,lp,'esriGeometryPoint')).features;
 assert.equal((await c.api.lpArcSource(ls,106,async()=>fc(here),lp,'esriGeometryPoint')).lpMirror,undefined);
 const raced=await c.api.lpArcSource(ls,106,slow(fc(here),60),lp,'esriGeometryPoint');
 assert.equal(raced.lpMirror?.s,fire.s);assert.equal(await raced.lpConfirm,true);
 assert.equal((await c.api.lpArcSource(ls,106,async()=>{throw Error('fora de serviço');},lp,'esriGeometryPoint')).lpMirror?.s,fire.s);
 assert.equal(c.api.lpMirrorLog.length,1);
 // Mesmo número de elementos com identificadores diferentes também é divergência.
 const other=here.length?here.map(f=>({...f,properties:{...f.properties,OBJECTID:-1}})):[{geometry:{type:'Polygon'},properties:{}}];
 const disputed=await c.api.lpArcSource(ls,106,async()=>fc(other),lp,'esriGeometryPoint');
 assert.equal(disputed.lpMirror,undefined);
 await new Promise(r=>setTimeout(r,30));
 assert.equal(c.api.lpMirrorLog.length,2);
 // Depois da divergência, a camada usa só o oficial nesta sessão.
 await assert.rejects(c.api.lpArcSource(ls,106,async()=>{throw Error('só oficial');},lp,'esriGeometryPoint'),/só oficial/);
 // Linhas e pontos também são filtrados pela caixa.
 assert.equal(c.api.lpBoxTouches({type:'LineString',coordinates:[[0,0],[2,2]]},[3,0,4,1]),false);
 assert.equal(c.api.lpBoxTouches({type:'LineString',coordinates:[[0,0],[2,2]]},[.9,.9,1.1,1.1]),true);
 assert.equal(c.api.lpBoxTouches({type:'Point',coordinates:[5,5]},[0,0,1,1]),false);
 assert.match(c.api.lpMirrorLine(new Map([['AUGI — levantamento DGT 2024',augi]])),/cópia própria de 17\/12\/2026.*1 camada da DGT/);
 // REN e RAN nacionais da DGT (OGC): cópia em reserva, só dentro da AML. A chave é o URL da coleção.
 const srupBase='https://ogcapi.dgterritorio.gov.pt/collections/',renUrl=srupBase+'srup_ren_areal',renMirror=indice[renUrl];
 assert.equal(renMirror.c,'nacional-dgt-srup');assert.equal(renMirror.modo,'reserva');
 assert.ok(indice[srupBase+'srup_ren_linear']&&indice[srupBase+'srup_ran']);
 const rs={d:{id:'renv',mirror:true,group:'Condicionantes vetoriais DGT',url:renUrl+'/items'}},rbox='-9.4888,38.7288,-9.4878,38.7298',aml=['cascais'];
 const okOfficial=async()=>({features:[],limited:false});
 // Ponto real em REN de Cascais (AVISO 12668/2024/2) e em área de exclusão de Cascais.
 const renHere=await c.api.lpMirrorRead(renMirror,rbox,'esriGeometryEnvelope');
 assert.ok(renHere.features.length&&renHere.features.every(f=>f.properties.municipio==='CASCAIS'&&f.properties.serv_data&&!('_fid' in f.properties)));
 const asOfficial=()=>renHere.features.map((f,i)=>({...f,properties:{...f.properties}}));
 // Oficial a falhar, parcial ou ilegível: responde a cópia, com a marca para a linha «cópia de <data>».
 for(const official of [async()=>{throw Error('HTTP 503');},async()=>({features:[],limited:true}),async()=>({features:[],limited:false,unreadable:true})]){
   const r=await c.api.lpOgcSource(rs,rbox,undefined,aml,official);
   assert.equal(r.limited,false);assert.equal(r.mirror?.s,'ren-areal');assert.equal(r.features.length,renHere.features.length);
   assert.match(c.api.lpMirrorLine(new Map([['REN',r.mirror]])),/cópia própria de 17\/12\/2026.*1 camada da DGT/);
 }
 // Oficial lento (mais de 4 s, escala 1/50): serve a cópia e a confirmação chega depois.
 const slowOk=()=>new Promise(r=>setTimeout(r,120,{features:asOfficial(),limited:false}));
 const lateRen=await c.api.lpOgcSource(rs,rbox,undefined,aml,slowOk);
 assert.equal(lateRen.mirror?.s,'ren-areal');assert.equal(await lateRen.confirm,true);
 // Oficial completo e igual: prevalece, sem marca de cópia.
 const sameRen=await c.api.lpOgcSource(rs,rbox,undefined,aml,async()=>({features:asOfficial(),limited:false}));
 assert.equal(sameRen.mirror,undefined);assert.equal(sameRen.features.length,renHere.features.length);
 await new Promise(r=>setTimeout(r,30));assert.equal(c.api.lpMirrorDiverged.has(renUrl),false);
 // Sem seleção na AML (ou município desconhecido) a cópia não responde.
 for(const munis of [undefined,[],['cascais','benavente'],['coimbra']])
   await assert.rejects(c.api.lpOgcSource(rs,rbox,undefined,munis,async()=>{throw Error('sem cópia');}),/sem cópia/);
 await assert.rejects(c.api.lpOgcSource({d:{...rs.d,mirror:false}},rbox,undefined,aml,async()=>{throw Error('sem sinal');}),/sem sinal/);
 // Polígono real grande (REN de Cascais, em fragmentos de várias quadrículas) lido só da cópia.
 const inland=await c.api.lpOgcSource(rs,'-9.41801,38.74399,-9.41799,38.74401',undefined,aml,async()=>{throw Error('oficial');});
 assert.equal(inland.features.length,1);assert.equal(inland.features[0].properties.serv_lei,'AVISO 12668/2024/2');
 // Exclusão sozinha, REN com exclusão e carta datada.
 const exclusion=await c.api.lpOgcSource(rs,'-9.3925,38.7510,-9.3924,38.7511',undefined,aml,async()=>{throw Error('oficial');});
 assert.ok(exclusion.features.length&&exclusion.features.every(f=>f.properties.tipologia==='Áreas de exclusão'&&f.properties.lpExclusao===true));
 assert.ok(renHere.features.every(f=>f.properties.tipologia==='Reserva Ecológica Nacional'));
 const renOnly=(await c.api.lpOgcSource(rs,rbox,undefined,aml,async()=>{throw Error('oficial');})).features;
 assert.ok(renOnly.length&&renOnly.every(f=>!f.properties.lpExclusao));
 // Reserva pura: com o oficial a responder a tempo, a cópia nem é pedida (sem comparação, sem divergência).
 const diffRen=await c.api.lpOgcSource(rs,rbox,undefined,aml,async()=>({features:asOfficial().map(f=>({...f,properties:{...f.properties,fid:-1}})),limited:false}));
 assert.equal(diffRen.mirror,undefined);
 await new Promise(r=>setTimeout(r,30));
 assert.equal(c.api.lpMirrorDiverged.has(renUrl),false);
 // Camada marcada como divergente (pela confirmação tardia): só oficial.
 c.api.lpMirrorDiverged.add(renUrl);
 await assert.rejects(c.api.lpOgcSource(rs,rbox,undefined,aml,async()=>{throw Error('só oficial');}),/só oficial/);
 // Divergência tardia: o oficial lento difere da cópia servida.
 c.api.lpMirrorDiverged.delete(renUrl);
 const lateDiffRen=await c.api.lpOgcSource(rs,rbox,undefined,aml,()=>new Promise(r=>setTimeout(r,120,{features:[],limited:false})));
 assert.equal(lateDiffRen.mirror?.s,"ren-areal");assert.equal(await lateDiffRen.confirm,false);
 // A confirmação tardia compara com uma cópia do vetor: alterar d.features (como o código do ponto) não a afeta.
 c.api.lpMirrorDiverged.delete(renUrl);
 const lateSame=await c.api.lpOgcSource(rs,rbox,undefined,aml,slowOk);
 lateSame.features=lateSame.features.filter(()=>false);
 assert.equal(await lateSame.confirm,true);
 c.api.lpMirrorDiverged.delete(renUrl);
 // REN linear: a cópia devolve as linhas que tocam a mesma caixa que o perímetro usa.
 const linUrl=srupBase+'srup_ren_linear',lin=indice[linUrl],ls2={d:{id:'renl',linear:true,mirror:true,group:'Condicionantes vetoriais DGT',url:linUrl+'/items'}};
 const lt=read(base+lin.c+'/'+lin.s+'/calc/'+read(base+lin.c+'/'+lin.s+'/index.json').calc.find(k=>read(base+lin.c+'/'+lin.s+'/calc/'+k+'.geojson').features.some(f=>f.properties.municipio==='CASCAIS'))+'.geojson').features.find(f=>f.properties.municipio==='CASCAIS');
 const lp0=(lt.geometry.type==='LineString'?lt.geometry.coordinates:lt.geometry.coordinates[0])[0],lbox=[lp0[0]-1e-5,lp0[1]-1e-5,lp0[0]+1e-5,lp0[1]+1e-5].join(',');
 const lr=await c.api.lpOgcSource(ls2,lbox,undefined,[env.amlNorm(lt.properties.municipio)],async()=>{throw Error('oficial');});
 assert.ok(lr.features.length&&lr.features.every(f=>/LineString/.test(f.geometry.type)));
}
// Ponto no limite de duas classes (A), UOPG do Barreiro (B) e possível alvará próximo (C).
{
 const sl=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>0&&j>i,a);return html.slice(i,j);};
 const c=vm.createContext({amlNorm:v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim(),lpCrusVersion:(p={})=>JSON.stringify([p.dtcc,p.data_pub_origem,p.registo_ou_deposito,p.situacao_pdm]),Math,Number,Set,JSON,Promise,fetch:async()=>{throw Error('sem rede')},lpEl:()=>({})});
 vm.runInContext(sl('function lpRingPosition(','// A margem recupera')+sl('  const lpUopg={','  function lpBarreiroRule(')+sl('  function lpUopgRef(','  async function lpUopgParcel(')+sl('  function lpAlvNear(','  function lpShowGaps(')+'this.api={lpEdgePair,lpEdgeText,lpUopgPoint,lpUopgRef,lpUopgDist,lpAlvNear,lpUopg};',c);
 const api=c.api,sq=(x,y,s)=>({type:'Polygon',coordinates:[[[x,y],[x+s,y],[x+s,y+s],[x,y+s],[x,y]]]});
 // A: dois polígonos que se tocam no ponto, mesma versão; versões diferentes; ponto no interior.
 const base={municipio:'X',data_pub_origem:'2020',registo_ou_deposito:'1',situacao_pdm:'Vigente'};
 const pa={...base,designacao_no_plano:'Espaço central'},pb={...base,designacao_no_plano:'Espaço verde'};
 const ga={geometry:sq(0,0,1)},gb={geometry:sq(1,0,1)};
 const edge=(p,alts,lon,lat,features=[ga,gb])=>api.lpEdgePair({p,alternatives:alts,lon,lat,features});
 assert.deepEqual(Array.from(edge(pa,[pb],1,.5)),['Espaço central','Espaço verde']);
 assert.equal(api.lpEdgeText(['A','B']),'O ponto está no limite entre «A» e «B».');
 assert.equal(api.lpEdgeText(['A','B','C']),'O ponto está no limite entre «A», «B» e «C».');
 assert.equal(edge(pa,[pb],.5,.5),null,'ponto no interior de um polígono');
 assert.equal(edge(pa,[{...pb,data_pub_origem:'2024'}],1,.5),null,'versões diferentes');
 assert.equal(edge(pa,[{...pb,municipio:'Y'}],1,.5),null,'concelhos diferentes');
 assert.equal(edge(pa,[],1,.5),null);
 // B: dados reais.
 const uopg=read('data/barreiro-uopg.geojson');assert.equal(uopg.features.length,166);
 const cen=f=>{const r=f.geometry.type==='Polygon'?f.geometry.coordinates[0]:f.geometry.coordinates[0][0];return r;};
 const U=new Map(uopg.features.map(f=>[f.properties.u,f]));
 const deep=(f,min)=>{const r=cen(f),xs=r.map(p=>p[0]),ys=r.map(p=>p[1]);let best=null;for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){const x=Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*i/40,y=Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*j/40;if(!c.lpGeometryCovers?.(f.geometry,x,y))continue;const d=api.lpUopgDist(f.geometry,x,y);if(d>min&&(!best||d>best.d))best={x,y,d};}return best;};
 vm.runInContext('this.api.cov=lpGeometryCovers',c);c.lpGeometryCovers=api.cov;
 api.lpUopg.f=uopg.features;
 const withPar=uopg.features.find(f=>f.properties.par?.ib&&f.properties.est==='validada'&&!f.properties.crus_div&&deep(f,30));
 const pin=deep(withPar,30),one=api.lpUopgPoint(pin.x,pin.y);
 assert.equal(one.units.length,1);const t1=api.lpUopgRef(one);
 assert.match(t1,new RegExp('^UOPG '+withPar.properties.u+' · .+ · Anexo I, ficha n\\.º '+withPar.properties.u+' · índice bruto '));assert.doesNotMatch(t1,/confirmar na planta|perto do limite/);
 // a menos de 15 m do limite: duas unidades (se houver vizinha) ou aviso de proximidade.
 const r0=cen(withPar),[ax,ay]=[r0[0][0],r0[0][1]],[bx,by]=[r0[1][0],r0[1][1]];
 const near=api.lpUopgPoint((ax+bx)/2,(ay+by)/2);assert.ok(near);
 const tn=api.lpUopgRef(near);assert.match(tn,near.units.length>1?/UOPG \d+ ou \d+: confirmar na planta/:/perto do limite/);
 const pair=uopg.features.flatMap(f=>{const r=cen(f);const m=api.lpUopgPoint((r[0][0]+r[1][0])/2,(r[0][1]+r[1][1])/2);return m&&m.units.length>1?[m]:[];})[0];
 if(pair)assert.match(api.lpUopgRef(pair),/^UOPG \d+ ou \d+(?: ou \d+)*: confirmar na planta$/);
 // provável ou categoria divergente: aviso; fora de qualquer unidade: nada.
 for(const f of uopg.features.filter(f=>f.properties.est==='provavel'||f.properties.crus_div).slice(0,3)){const q=deep(f,0.1)||{x:cen(f)[0][0],y:cen(f)[0][1]};const m=api.lpUopgPoint(q.x,q.y);if(m?.units.length===1)assert.match(api.lpUopgRef(m),/confirmar na planta de UOPG/);}
 assert.equal(api.lpUopgPoint(-9.2,38.6),null);assert.equal(api.lpUopgRef(null),'');
 // C: alvarás.
 const al=read('data/aml-alvara-pontos.json');assert.equal(al.pontos.length,132);api.lpAlv=null;vm.runInContext('lpAlv.d=null',c);
 const pt=al.pontos.find(p=>p[2]==='sintra'),dlat=m=>m/110540,dlon=(m,lat)=>m/(111320*Math.cos(lat*Math.PI/180));
 vm.runInContext('this.setAlv=d=>{lpAlv.d=d}',c);c.setAlv(al.pontos);
 const ctx=(lon,lat,town)=>({point:true,center:[lon,lat],zones:[{p:{municipio:town}}]});
 const hit=api.lpAlvNear(ctx(pt[0]+dlon(100,pt[1]),pt[1],'Sintra'));assert.ok(hit&&hit.alvara===pt[3]&&hit.url===pt[6]);
 assert.equal(api.lpAlvNear(ctx(pt[0]+dlon(200,pt[1]),pt[1],'Sintra')),null);
 assert.equal(api.lpAlvNear(ctx(pt[0],pt[1],'Cascais')),null,'outro concelho');
 assert.equal(api.lpAlvNear({point:true,center:[pt[0],pt[1]],zones:[]}),null);
 assert.equal(api.lpAlvNear({point:false,geometry:sq(pt[0]-dlon(120,pt[1]),pt[1]-dlat(20),dlon(100,pt[1])),zones:[{p:{municipio:'sintra'}}]})?.alvara,pt[3],'perímetro a ≤150 m');
 assert.ok(al.pontos.every(p=>/^https:\/\/diariodarepublica\.pt\//.test(p[6])));
}
console.log(JSON.stringify({status:'passed',plans:b.candidates.length,rules:r.rules.length,engineCases,designationCases,manualMunicipalityChecks:review.municipalities.length,realDocumentCases:review.realDocumentCases.length,inventoryRecords:inventory.length,coverage:out},null,2));

// REN municipal de Loures (18/12/2026): camadas loRen/loRenL, exclusões subtraídas, Loures fora da lista «sem vetor» e vigiado no inventário municipal.
{
 const lo=html.slice(html.indexOf('{"id":"loRen",'));const def=JSON.parse(lo.slice(0,lo.indexOf('},\n')+1));
 assert.deepEqual(def.renExclusionIds,[504]);assert(def.ids.includes(504)&&def.renMunicipal);
 for(const id of [83,84,85,86,87,88,89,90,91,100,103,105,107,501])assert(def.ids.includes(id),'loRen sem a camada '+id);
 assert(!def.ids.includes(106)&&!def.ids.includes(93),'106 é incêndio e 93 é RAN');
 assert.match(html,/const lpRenMunicipalVector = \{"1107":"loures"\};/);
 assert(!/const lpRenReview = [^\n]*loures/.test(html));
 const {createRequire}=await import('node:module');let turf=null;try{turf=createRequire(import.meta.url)('@turf/turf');}catch{}
 if(turf){
  const minus=new Function(html.slice(html.indexOf(' function lpRenMinus('),html.indexOf(' function clipUnion('))+'return lpRenMinus;')();
  const sq=(x0,y0,x1,y1)=>turf.polygon([[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]]]);
  const ren=sq(-9.2,38.8,-9.199,38.801),ex=sq(-9.2,38.8,-9.1995,38.801);
  const r=minus(turf,ren,ex);assert(Math.abs(turf.area(r)/turf.area(ren)-.5)<.01,'metade excluída');
  assert.equal(minus(turf,ex,ren),null,'tudo excluído');
 }else console.log('validate-map: @turf/turf indisponível; diferença da REN municipal não testada.');
}
