// Read the nationwide DGT inventory without geometries. Presence is not proof of complete coverage.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const read = file => fs.readFile(new URL('../' + file,import.meta.url),'utf8');
const normalize = s => String(s).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const {municipalities} = JSON.parse(await read('data/aml-crus-designation-coverage.json'));
const {records} = JSON.parse(await read('data/aml-pdm-ren-source-catalog.json'));
const metadata = new Set(records.filter(r=>r.type==='REN').map(r=>normalize(r.municipio)));
const app = JSON.parse((await read('index.html')).match(/const lpRenReview = (\{[^\n]+\});/)[1]);
assert.equal(municipalities.length,18);
const endpoint='https://ogcapi.dgterritorio.gov.pt/collections/srup_ren_areal/items';
const seen=new Set(), features=[];
let count, pages=0;
for (;;) {
  const offset=features.length;
  const url=endpoint+'?f=json&limit=100&skipGeometry=true&offset='+offset;
  const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
  assert(response.ok,url+' HTTP '+response.status);
  const data=await response.json();
  assert.equal(data.type,'FeatureCollection');
  count ??= data.numberMatched;
  assert(Number.isSafeInteger(count)&&count>0&&count===data.numberMatched,'Total ausente ou instável');
  assert(data.features.length>0&&++pages<=100,'Paginação sem progresso');
  for(const {properties:p} of data.features) {
    assert(p&&Number.isInteger(p.fid)&&!seen.has(p.fid),'Identificador ausente ou repetido');
    seen.add(p.fid);
    assert(p.municipio&&p.dtcc,'Registo sem identificação municipal');
    features.push(p);
  }
  const next=data.links?.find(l=>l.rel==='next');
  if(!next)break;
  assert.equal(Number(new URL(next.href,url).searchParams.get('offset')),features.length);
  assert(features.length<count);
  await new Promise(resolve=>setTimeout(resolve,500));
}
assert.equal(features.length,count,'Resposta parcial da DGT');
const results=municipalities.map(({municipio,dtcc})=>{
  const byCode=features.filter(p=>String(p.dtcc)===dtcc);
  const byName=features.filter(p=>normalize(p.municipio)===municipio);
  assert.deepEqual(byCode,byName,'Confirmar nome e código de '+municipio);
  return {municipio,dtcc,metadata:metadata.has(municipio),ids:byCode.map(p=>p.fid)};
});
const absent=results.filter(m=>!m.ids.length);
const review=Object.fromEntries(absent.map(m=>[m.dtcc,m.municipio]));
console.log(JSON.stringify({endpoint,checkedAt:new Date().toISOString(),count,pages,results},null,2));
assert.deepEqual(review,app,'Cobertura da REN mudou. Rever as fontes e o aviso antes de mudar a aplicação.');
console.log(count+' registos distintos, '+pages+' páginas. Cobertura vetorial por confirmar em '+absent.map(m=>m.municipio).join(', ')+'.');
