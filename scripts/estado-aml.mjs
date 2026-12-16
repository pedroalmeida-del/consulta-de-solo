// Executar na raiz do repositório. Usa o mesmo carregador local e as mesmas regras da biblioteca.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html');
const writeIndex=process.argv.includes('--write');
const writeReportOnly=process.argv.includes('--write-report');
const writeReport=writeIndex||writeReportOnly;
assert(!(writeIndex&&writeReportOnly),'Escolher --write ou --write-report');
const sample=JSON.parse(read('data/aml-interpretation-review.json')).spatialSample;
const {coverage}=JSON.parse(execFileSync(process.execPath,['scripts/validate-map.mjs'],{encoding:'utf8'}));
const start=html.indexOf('let lpLibraryPromise='),end=html.indexOf('function lpDocName(t)',start);
assert(start>0&&end>start);
const env=vm.createContext({fetch:async file=>{
  assert(/^\.\/data\/aml-[a-z0-9-]+\.json$/.test(file));
  return {ok:true,json:async()=>JSON.parse(read(file))};
}});
const library=html.slice(start,end);
const load=html.match(/function amlNorm\(v\)\{[^\n]+/)[0]+'\n'+(writeReport?library.replace(/const lpDocIndex=.+;/,'const lpDocIndex={};'):library);
const {records,unavailable}=await vm.runInContext(load+'\nlpLoadLibrary()',env);
assert.equal(unavailable.length,0,'Ficheiros em falta na biblioteca');
// A falha de uma fonte de outro concelho ou de outro tema não é uma lacuna da seleção.
const scope={};
for(const [file,part] of vm.runInContext('lpDocParts',env)){
  const data=await part.promise,rows=data.records||data.newActs;
  const topics={};
  for(const record of rows){
    const type=env.lpDocCategory(record.topic);
    if(['PDM','RMUE'].includes(type)&&!env.lpDocVerified(record))continue;
    const topic=['PDM','RMUE'].includes(type)?'geral':type;
    (topics[topic]??=new Set()).add(env.amlNorm(record.municipio));
  }
  scope[file]={count:rows.length,topics:Object.fromEntries(Object.entries(topics).map(([k,v])=>[k,[...v].sort()]))};
}
const marker=/const lpDocIndex=.+;/;
assert(marker.test(html));
const catalog=JSON.parse(read('data/aml-pdm-parameter-rules.json'));
const hashes=Object.fromEntries(Object.entries(catalog.municipalities).map(([m,meta])=>{
  const rules=catalog.rules.filter(r=>r.municipio===m);
  return [m,createHash('sha256').update(JSON.stringify([meta,rules])).digest('hex')];
}));
const ruleMarker=/const lpRuleIndex=.+;/;
assert(ruleMarker.test(html));
const generated=html.replace(marker,'const lpDocIndex='+JSON.stringify(scope)+';')
  .replace(ruleMarker,'const lpRuleIndex='+JSON.stringify(hashes)+';');
if(writeIndex&&generated!==html)fs.writeFileSync('index.html',generated);
else if(!writeReportOnly)assert(generated===html,'Atualizar o âmbito dos índices documentais com node scripts/estado-aml.mjs --write');
const manifest=JSON.parse(read('data/aml-supplemental-document-library.json'));
for(const [city,url,kind] of manifest.recheckedLinks){
  assert(records.some(r=>r.municipio===city&&r.url===url&&r.technicalAccess===kind&&r.technicalChecked===manifest.recheckedOn),url);
}
const copies=Object.entries(manifest.matchingPdfSha256);
assert.equal(copies.length,119);
for(const [url,digest] of copies){
  assert.match(digest,/^[a-f0-9]{64}$/);
  assert.equal(records.find(r=>r.url===url)?.sha256,digest);
  assert(!records.some(r=>r.url===url.replace('://www.', '://')));
}
for(const conflict of [{legalStatus:'revogado'},{legalStatus:'por_validar',sha256:'f'.repeat(64)}]){
  const key='amadora|'+copies.find(([url])=>url.includes('cm-amadora.pt'))[0];
  const separate=new Map([[key,{}],[key.replace('://www.', '://'),conflict]]);
  env.lpGroupCopies(separate,manifest);
  assert.equal(separate.size,2);
}
const supplement=JSON.parse(read('data/aml-document-library-supplement.json'));
for(const [city,target,copy,digest] of supplement.noticeCopies){
  const act=records.find(r=>r.municipio===city&&r.url===target);
  assert.match(digest,/^[a-f0-9]{64}$/);
  assert.equal(act.legalStatus,'revogado');
  assert.equal(act.alternativeUrl,copy);
  assert(!records.some(r=>r.url===copy));
  assert.equal(records.filter(r=>r.noticeUrl===target&&r.legalStatus==='revogado'&&r.sha256).length,1);
}
assert.equal(coverage.length,18);
assert.equal(new Set(records.map(r=>r.municipio+'|'+r.url)).size,records.length);
const names={'setubal':'Setúbal','vila franca de xira':'Vila Franca de Xira'};
const name=m=>names[m]||m[0].toUpperCase()+m.slice(1);
const gaps=key=>Object.values(JSON.parse(html.match(new RegExp('const '+key+' = (\\{[^\\n]+\\});'))[1]));
const ren=gaps('lpRenReview'),lines=gaps('lpRenOnlyAreas'),ran=gaps('lpRanReview');
const audit=JSON.parse(read('data/aml-document-access-verification.json'));
const requestUrl=url=>url.split('#')[0];
const results=new Map(audit.results.map(result=>[requestUrl(result.url),result.result]));
const accessCategories=new Map([
  ['pdf_signature_confirmed','pdf'],['html_obtained','html'],
  ['zip_signature_confirmed','other'],['tiff_signature_confirmed','other'],
  ['dwf_signature_confirmed','other'],['ole_signature_confirmed','other'],['other_response_obtained','other'],
  ['http_error','failed'],['network_error','failed']
]);
const accessCounts=()=>({pdf:0,html:0,other:0,failed:0,unchecked:0});
function accessCategory(record){
  const hash=manifest.matchingPdfSha256[record.url];
  if(hash&&hash===record.sha256)return 'pdf';
  const status=record.technicalAccess||results.get(requestUrl(record.url));
  if(!status)return 'unchecked';
  assert(accessCategories.has(status),'Estado técnico desconhecido: '+status);
  return accessCategories.get(status);
}
// Enviar à app só os insucessos ainda pertinentes, sem carregar a auditoria de todas as fontes.
const failureIndex={checked:audit.generatedUtc.slice(0,10),byUrl:{}};
const checks=new Map(audit.results.map(x=>[requestUrl(x.url),x]));
for(const r of records){
  if(r.legalStatus!=='por_validar'||r.alternativeUrl||r.municipalUrl||accessCategory(r)!=='failed')continue;
  const check=checks.get(requestUrl(r.url));
  const code=r.technicalAccess?r.technicalHttp:check?.http;
  failureIndex.byUrl[r.url]=code===403?'denied':code===404?'missing':/timed out|timeout/i.test(check?.error||'')?'timeout':'failed';
}
const libraryPath='data/aml-document-library.json',catalogue=JSON.parse(read(libraryPath));
if(writeIndex){
  catalogue.failureIndex=failureIndex;
  const updated=JSON.stringify(catalogue,null,2)+'\n';
  if(read(libraryPath).replaceAll('\r\n','\n')!==updated)fs.writeFileSync(libraryPath,updated);
}else assert.deepEqual(catalogue.failureIndex,failureIndex,'Atualizar falhas de acesso com node scripts/estado-aml.mjs --write');
const technical=accessCounts();
const technicalByMunicipality={};
const technicalRows=[];
const rows=[],missing=[];
let seen=0,matches=0,context=0,total=0;
for(const m of coverage){
  const city=m.municipio;
  assert.equal(sample.results.filter(r=>r.municipio===city&&r.status==='classe_verificada').length,1);
  assert(!m.partial&&m.contextOnly<=m.matched&&m.matched+m.unmatched.length===m.observed);
  const cityRecords=records.filter(r=>r.municipio===city);
  const counts=env.lpDocBreakdown(cityRecords);
  const access=accessCounts();
  for(const record of cityRecords){
    if(record.legalStatus!=='por_validar')continue;
    access[accessCategory(record)]++;
  }
  const cityAccess=Object.values(access);
  assert.equal(cityAccess.reduce((sum,n)=>sum+n,0),counts.pending,city+' · ligações por validar');
  for(const key of Object.keys(technical))technical[key]+=access[key];
  technicalByMunicipality[city]=access;
  technicalRows.push('| '+[name(city),counts.pending,...cityAccess].join(' | ')+' |');
  const gaps=[ren.includes(city)?'REN':lines.includes(city)?'REN linear':'',ran.includes(city)?'RAN':''].filter(Boolean);
  rows.push('| '+[name(city),counts.total,counts.published,counts.pending,counts.archive,
    m.matched+'/'+m.observed,m.contextOnly,gaps.join(', ')||'—'].join(' | ')+' |');
  for(const u of m.unmatched)missing.push('- '+name(city)+' · '+u.designation+' ('+u.date.slice(0,10)+')');
  total+=counts.total;seen+=m.observed;matches+=m.matched;context+=m.contextOnly;
}
assert.equal(total,records.length);
const all=env.lpDocBreakdown(records);
const technicalTotals=Object.values(technical);
assert.equal(technicalRows.length,18);
assert.equal(technicalTotals.reduce((sum,n)=>sum+n,0),all.pending,'AML · ligações por validar');
const doc=[
  '# Evidência disponível nos 18 municípios da AML','',
  'Nenhum concelho tem validação integral demonstrada. Não existe uma lista exaustiva de documentos, alterações, condicionantes e títulos aplicáveis a todos os prédios. As contagens abaixo medem tarefas distintas e não se somam numa percentagem de confiança.','',
  '| Município | Ligações | Publicação identificada | Por validar | Arquivo e procedimentos | CRUS com referência | Só enquadramento | Lacunas DGT |',
  '|---|---:|---:|---:|---:|---:|---:|---|',...rows,
  '| **AML** | '+[total,all.published,all.pending,all.archive,matches+'/'+seen,context,''].join(' | ')+' |','',
  '## Acesso técnico das ligações por validar','',
  '| Município | Por validar | PDF identificado | Página HTML obtida | Outra resposta | Falha registada | Sem verificação |',
  '|---|---:|---:|---:|---:|---:|---:|',...technicalRows,
  '| **AML** | '+[all.pending,...technicalTotals].join(' | ')+' |','',
  'A tabela cruza os endereços da biblioteca com a [verificação técnica de '+audit.generatedUtc.slice(0,10)+'](../data/aml-document-access-verification.json) e com as provas de acesso da própria biblioteca. O endereço é comparado sem o fragmento que indica uma página ou secção. Para cada ligação conta a prova direta de acesso registada na biblioteca, quando disponível, ou o resultado da verificação em lote.','',
  '- **PDF identificado** indica uma assinatura de ficheiro reconhecida ou um PDF comparado integralmente por SHA-256. **Página HTML obtida** indica que o servidor devolveu HTML. **Outra resposta** inclui formatos como ZIP, TIFF ou DWF e respostas cujo formato continua por confirmar. A resposta técnica deixa por verificar o conteúdo, a versão e a vigência.','',
  '- **Falha registada** significa que a tentativa devolveu um erro HTTP ou de rede. **Sem verificação** significa que não há resultado técnico registado para aquela ligação. A falha de uma ligação deixa em aberto o acesso por outras fontes oficiais.','',
  '## Como ler o balanço','',
  '- A biblioteca conta cada URL uma vez por concelho. Em Loures e na Amadora, '+copies.length+' pares de PDF com e sem www foram agrupados após comparação integral por SHA-256. Ligações distintas podem remeter para o mesmo documento. Uma publicação identificada pode ter alterações posteriores ou abranger apenas parte de uma norma. O arquivo inclui procedimentos, referências históricas e revogações.',
  '- A fração CRUS indica as combinações de classificação, categoria, designação e versão observadas com referência no motor da aplicação. Os casos de mero enquadramento já estão incluídos no numerador. A fração não mede percentagem do território, precisão jurídica ou edificabilidade.',
  '- A coluna de lacunas apresenta as ausências conhecidas nos inventários vetoriais consultados da Reserva Ecológica Nacional (REN) e da Reserva Agrícola Nacional (RAN). Um travessão significa apenas que não foi identificada essa lacuna. A presença de um registo não prova cobertura integral.',
  '- Há um [ponto CRUS real verificado por concelho](../data/aml-interpretation-review.json), com última conferência registada em '+sample.recheckedAt.slice(0,10)+'. Continuam por validar a incidência por perímetro, os regimes especiais, os alvarás e aditamentos por lote, as exceções e a capacidade física efetiva.','',
  '## Combinações sem referência específica','',...missing,'',
  'A designação pode ser indeterminada na própria fonte. Confirmar a carta e o regime aplicável antes de introduzir qualquer parâmetro.','',
  '## Reprodução','',
  'Na raiz do projeto, executar `node scripts/estado-aml.mjs` para conferir este ficheiro. A opção `--write-report` atualiza só este balanço. A opção `--write` atualiza também os índices da aplicação. As verificações externas são separadas em [RAN](../scripts/audit-ran-aml.mjs) e [REN](../scripts/audit-ren-aml.mjs).',''
].join('\n');
const output='docs/estado-aml.md';
const accessSummaryPath='data/aml-access-summary.json';
const accessSummary=JSON.stringify(technicalByMunicipality,null,2)+'\n';
if(writeReport){
  if(read(output).replaceAll('\r\n','\n')!==doc)fs.writeFileSync(output,doc);
  fs.writeFileSync(accessSummaryPath,accessSummary);
}else{
  assert.equal(read(output).replaceAll('\r\n','\n'),doc,'Rever alterações e atualizar o balanço');
  assert.equal(read(accessSummaryPath).replaceAll('\r\n','\n'),accessSummary,'Atualizar o resumo com node scripts/estado-aml.mjs --write-report');
}
console.log({all,technical,matches,seen,context,missing:missing.length});
