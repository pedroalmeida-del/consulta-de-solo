// Executar na raiz do repositório. Usa o mesmo carregador local e as mesmas regras da biblioteca.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html');
const sample=JSON.parse(read('data/aml-interpretation-review.json')).spatialSample;
const {coverage}=JSON.parse(execFileSync(process.execPath,['scripts/validate-map.mjs'],{encoding:'utf8'}));
const start=html.indexOf('let lpLibraryPromise='),end=html.indexOf('function lpDocName(t)',start);
assert(start>0&&end>start);
const env=vm.createContext({fetch:async file=>{
  assert(/^\.\/data\/aml-[a-z0-9-]+\.json$/.test(file));
  return {ok:true,json:async()=>JSON.parse(read(file))};
}});
const load=html.match(/function amlNorm\(v\)\{[^\n]+/)[0]+'\n'+(process.argv.includes('--write')?html.slice(start,end).replace(/const lpDocIndex=.+;/,'const lpDocIndex={};'):html.slice(start,end));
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
if(process.argv.includes('--write')&&generated!==html)fs.writeFileSync('index.html',generated);
else assert(generated===html,'Atualizar o âmbito dos índices documentais com node scripts/estado-aml.mjs --write');
const manifest=JSON.parse(read('data/aml-supplemental-document-library.json'));
for(const [city,url,kind] of manifest.recheckedLinks){
  assert(records.some(r=>r.municipio===city&&r.url===url&&r.technicalAccess===kind&&r.technicalChecked===manifest.recheckedOn),url);
}
const copies=Object.entries(manifest.matchingPdfSha256);
assert.equal(copies.length,112);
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
const rows=[],missing=[];
let seen=0,matches=0,context=0,total=0;
for(const m of coverage){
  const city=m.municipio;
  assert.equal(sample.results.filter(r=>r.municipio===city&&r.status==='classe_verificada').length,1);
  assert(!m.partial&&m.contextOnly<=m.matched&&m.matched+m.unmatched.length===m.observed);
  const counts=env.lpDocBreakdown(records.filter(r=>r.municipio===city));
  const gaps=[ren.includes(city)?'REN':lines.includes(city)?'REN linear':'',ran.includes(city)?'RAN':''].filter(Boolean);
  rows.push('| '+[name(city),counts.total,counts.published,counts.pending,counts.archive,
    m.matched+'/'+m.observed,m.contextOnly,gaps.join(', ')||'—'].join(' | ')+' |');
  for(const u of m.unmatched)missing.push('- '+name(city)+' · '+u.designation+' ('+u.date.slice(0,10)+')');
  total+=counts.total;seen+=m.observed;matches+=m.matched;context+=m.contextOnly;
}
assert.equal(total,records.length);
const all=env.lpDocBreakdown(records);
const doc=[
  '# Evidência disponível nos 18 municípios da AML','',
  'Nenhum concelho tem validação integral demonstrada. Não existe uma lista exaustiva de documentos, alterações, condicionantes e títulos aplicáveis a todos os prédios. As contagens abaixo medem tarefas distintas e não se somam numa percentagem de confiança.','',
  '| Município | Ligações | Publicação identificada | Por validar | Arquivo e procedimentos | CRUS com referência | Só enquadramento | Lacunas DGT |',
  '|---|---:|---:|---:|---:|---:|---:|---|',...rows,
  '| **AML** | '+[total,all.published,all.pending,all.archive,matches+'/'+seen,context,''].join(' | ')+' |','',
  '## Como ler o balanço','',
  '- A biblioteca conta cada URL uma vez por concelho. Em Loures e na Amadora, '+copies.length+' pares de PDF com e sem www foram agrupados após comparação integral por SHA-256. Ligações distintas podem remeter para o mesmo documento. Uma publicação identificada pode ter alterações posteriores ou abranger apenas parte de uma norma. O arquivo inclui procedimentos, referências históricas e revogações.',
  '- A fração CRUS indica as combinações de classificação, categoria, designação e versão observadas com referência no motor da aplicação. Os casos de mero enquadramento já estão incluídos no numerador. A fração não mede percentagem do território, precisão jurídica ou edificabilidade.',
  '- A coluna de lacunas apresenta as ausências conhecidas nos inventários vetoriais consultados da Reserva Ecológica Nacional (REN) e da Reserva Agrícola Nacional (RAN). Um travessão significa apenas que não foi identificada essa lacuna. A presença de um registo não prova cobertura integral.',
  '- Há um [ponto CRUS real verificado por concelho](../data/aml-interpretation-review.json), com última conferência registada em '+sample.recheckedAt.slice(0,10)+'. Continuam por validar a incidência por perímetro, os regimes especiais, os alvarás e aditamentos por lote, as exceções e a capacidade física efetiva.','',
  '## Combinações sem referência específica','',...missing,'',
  'A designação pode ser indeterminada na própria fonte. Confirmar a carta e o regime aplicável antes de introduzir qualquer parâmetro.','',
  '## Reprodução','',
  'Na raiz do projeto, executar `node scripts/estado-aml.mjs` para conferir este ficheiro ou usar `--write` para o atualizar após rever os dados. As verificações externas são separadas em [RAN](../scripts/audit-ran-aml.mjs) e [REN](../scripts/audit-ren-aml.mjs).',''
].join('\n');
const output='docs/estado-aml.md';
if(process.argv.includes('--write'))fs.writeFileSync(output,doc);
else assert.equal(read(output).replaceAll('\r\n','\n'),doc,'Rever alterações e atualizar o balanço');
console.log({all,matches,seen,context,missing:missing.length});
