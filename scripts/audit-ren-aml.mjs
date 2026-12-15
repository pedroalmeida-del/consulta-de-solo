// Read the nationwide DGT inventory without geometries. Presence is not proof of complete coverage.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const read = file => fs.readFile(new URL('../' + file,import.meta.url),'utf8');
const normalize = s => String(s).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const {municipalities} = JSON.parse(await read('data/aml-crus-designation-coverage.json'));
const {records} = JSON.parse(await read('data/aml-pdm-ren-source-catalog.json'));
const metadata = new Set(records.filter(r=>r.type==='REN').map(r=>normalize(r.municipio)));
const html=await read('index.html');
const app = JSON.parse(html.match(/const lpRenReview = (\{[^\n]+\});/)[1]);
const onlyAreas = JSON.parse(html.match(/const lpRenOnlyAreas = (\{[^\n]+\});/)[1]);
assert.equal(municipalities.length,18);
for (const kind of ['areal','linear']) {
const endpoint='https://ogcapi.dgterritorio.gov.pt/collections/srup_ren_'+kind+'/items';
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
console.log(kind+' · '+count+' registos distintos, '+pages+' páginas. Sem registos em '+absent.map(m=>m.municipio).join(', ')+'.');
if(kind==='areal'){
  assert.deepEqual(review,app,'Cobertura da REN mudou. Rever as fontes e o aviso antes de mudar a aplicação.');
  continue;
}
// Vértice real no canto do terreno. Controlo independente por recorte de segmentos no Seixal.
assert.deepEqual(review,{...app,...onlyAreas},'Inventário linear alterado. Rever aviso e data da consulta.');
const api = new Function(html.slice(html.indexOf('function lpRingPosition('),html.indexOf('function lpOgcMatchedCount('))+
  'return {contact:lpLineContacts,query:lpLineQueryBox}')();
const x=-9.15084923509822,y=38.64802540336073,e=.00001;
const url=endpoint+'?bbox='+api.query([x,y,x+e,y+e].join(','))+'&limit=500&f=json';
const response=await fetch(url,{signal:AbortSignal.timeout(25000)});
assert(response.ok,'Seixal HTTP '+response.status);
const data=await response.json();
assert.equal(data.numberMatched,data.features.length);
const line=data.features.find(f=>f.properties?.fid===93);
assert(line&&String(line.properties.dtcc)==='1510','Rever elemento 93 e amostra do Seixal');
assert.equal(line.geometry.type,'MultiLineString');
for (const [a,b,hit] of [[x,y,true],[x+.00005,y,false],[-9.117248123147263,38.63199916116553,true]]) {
  const parcel={type:'Polygon',coordinates:[[[a-e,b-e],[a+e,b-e],[a+e,b+e],[a-e,b+e],[a-e,b-e]]]};
  for (const g of [parcel,{type:'Point',coordinates:[a,b]}]) {
    const result=api.contact({features:[line]},g,[a-e,b-e,a+e,b+e]);
    assert(!result.limited && !!result.features.length===hit,'Contacto divergente '+g.type+' '+a);
  }
}
console.log('Seixal · elemento 93 · '+line.geometry.coordinates.flat().length+' vértices. Contacto no vértice, no segmento e controlo exterior confirmados para ponto e perímetro.');
}
