// Run without flags for deterministic tests. --live checks the municipal data and the exact client request.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {booleanPointInPolygon} from '@turf/turf';

const html=fs.readFileSync('index.html','utf8');
const service='https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_TERRITORIO_INTER/MapServer';
const layers=[
  ['sren',641,46,'Reserva Ecológica Nacional'],
  ['sran',643,41,'Reserva Agrícola Nacional'],
  ['sfire',845,224,'Proteção ao Risco de Incêndio - Classe de Risco de Incêndio (alta ou muito alta)'],
];
const points=[
  [[-9.136,38.583],[46,41,224]],
  [[-9.136,38.586],[46,null]],
  [[-9.136,38.59],[null,null]],
  [[-9.135321,38.631227],[,,null]],
];
const src=html.slice(html.indexOf('function lpRingPosition('),html.indexOf('function lpOgcMatchedCount('))
  +html.slice(html.indexOf('async function arcIds('),html.indexOf('let lpProjPromise='));
assert(src.includes('async function arcFeatures('));
const params=o=>new URLSearchParams(o).toString();
async function request(url){
  assert(url.startsWith(service+'/'));
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)});
  assert.equal(r.status,200,url);
  const j=await r.json();
  assert(!j.error,JSON.stringify(j.error));
  return j;
}
function query(d,json,geometry,type='esriGeometryPoint'){
  // Esta auditoria mede o serviço oficial: a cartografia própria fica desligada.
  const ctx=vm.createContext({params,json,get:async()=>{throw Error('Cópia desligada');}});
  vm.runInContext(src,ctx);
  return ctx.arcFeatures({d},geometry,type);
}
const live=process.argv.includes('--live');
let simulated=0,checked=0;
for(const [i,[key,id,object,title]] of layers.entries()){
  const line=html.split(/\r?\n/).find(s=>s.includes('{id:"'+key+'",'));
  const d=vm.runInNewContext('('+line.trim().replace(/,$/,'')+')',{seixal:service});
  assert.equal(d.url,service);
  assert.deepEqual([...d.ids],[id]);
  const geometry={type:'Polygon',coordinates:[[[-10,38],[-9,38],[-9,39],[-10,39],[-10,38]]]};
  const hit={type:'Feature',properties:{OBJECTID:object,TI:title},geometry};
  const other={...hit,properties:{OBJECTID:0,TI:title+' (exclusão)'}};
  const bad={...hit,properties:{}};
  for(const [features,expected,limited,extra] of [
    [[hit],1,false], [[],0,false], [[hit,other],1,true], [[other],0,true],
    [[bad],0,true], [[{...hit,geometry:null}],0,true], [[hit],1,true,{properties:{exceededTransferLimit:true}}],
  ]){
    for(const [geom,type] of [['-9.136,38.583','esriGeometryPoint'],['-9.14,38.58,-9.13,38.59','esriGeometryEnvelope']]){
      const res=await query(d,async url=>{
        const q=new URL(url).searchParams;
        assert.equal(q.get('where'),"TI='"+title+"'");
        assert.equal(q.get('geometryType'),type);
        return {type:'FeatureCollection',features,...extra};
      },geom,type);
      assert.equal(res.features.length,expected);
      if(expected)assert.equal(res.features[0].properties.OBJECTID,object);
      assert.equal(res.limited,limited);
      simulated++;
    }
  }
  for(const coordinates of [[[]],[[[1,2]]],[[[0,0],[1,0],[1,1],[0,0]]]]){
    const res=await query(d,async()=>({type:'FeatureCollection',features:[{...hit,geometry:{type:'Polygon',coordinates}}]}),'-9.136,38.583');
    assert.equal(res.features.length,0);
    assert(res.limited);
    simulated++;
  }
  if(!live)continue;
  const meta=await request(service+'/'+id+'?f=pjson');
  const renderer=meta.drawingInfo.renderer;
  assert.equal(renderer.field1,'TI');
  assert.deepEqual(renderer.uniqueValueInfos.map(x=>x.value),[title],'Legenda municipal mudou. Rever o filtro.');
  for(const [pt,ids] of points){
    if(ids[i]===undefined)continue;
    const res=await query(d,request,pt.join(','));
    assert.equal(res.limited,false);
    const returned=Array.from(res.features,f=>f.properties.OBJECTID??f.id);
    console.log(JSON.stringify({id,pt,returned}));
    assert.deepEqual(returned,ids[i]===null?[]:[ids[i]]);
    for(const f of res.features)assert(booleanPointInPolygon(pt,f),'Ponto fora da geometria');
    checked++;
  }
}
console.log('Seixal. '+simulated+' controlos locais. '+checked+' consultas municipais confirmadas.');
