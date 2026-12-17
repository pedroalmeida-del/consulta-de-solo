import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as turf from '@turf/turf';
const html=fs.readFileSync('index.html','utf8');
const read=()=>fs.readFileSync('data/lisboa-folha7.json','utf8');
const env=vm.createContext({crypto,TextEncoder,AbortSignal,turfLoad:async()=>turf,fetch:async()=>({ok:true,text:read}),
  lpParkingMunicipality:()=>'lisboa',lpZoneGap:()=>false,lpLisbonParkingBlock:c=>c.block});
const end=html.indexOf('\n  }',html.indexOf('function lpOnSegment'))+4;
vm.runInContext(html.slice(html.indexOf('function lpRingPosition'),end),env);
vm.runInContext(html.slice(html.indexOf('function lpNearEdge'),html.indexOf(' // Ponto: aplica a qualificação de 2026')),env);
vm.runInContext(html.slice(html.indexOf('let lpLxData'),html.indexOf('function lpLxShow')),env);
const d=await env.lpLxLoad();
for(const [x,y,z] of [[-9.099,38.768,'A'],[-9.098789,38.769731,'B'],[-9.128747,38.731566,'C'],[-9.14,38.73,'D'],[-9.145319,38.717546,'faixa'],[-9.099266,38.775237,null],[...d.A.coordinates[0][0][0],null]]){
  assert.equal(env.lpLxPosition(d,[x,y]),z);
}
const box=(x,y,w=.0001)=>turf.bboxPolygon([x-w,y-.0001,x+w,y+.0001]).geometry;
const a=box(-9.149,38.725),b=box(-9.14,38.73),outside=box(-9.099266,38.775237);
const run=(geometry,extra={})=>env.lpLxResult({zones:[],hits:[],complete:true,geometry,...extra});
assert.equal((await run(a)).zone,'A');
assert.equal((await run(b)).zone,'D');
for(const extra of [{block:'PU'},{complete:false},{crusFailed:true},{overlap:1}])assert(!(await run(b,extra)).zone);
assert(!(await run(outside)).zone);
const band=await run(box(-9.145319,38.717546));
assert.match(band.text,/faixa sem trama/);assert(!band.zone);
assert.match((await env.lpLxResult({zones:[],hits:[],point:true,center:[-9.145319,38.717546]})).text,/faixa sem trama/);
const split=(second)=>turf.multiPolygon([a.coordinates,second.coordinates]).geometry;
assert.match((await run(split(b))).text,/Sem maioria/);
const majority=await run(split(box(-9.14,38.73,.00005)));
assert.match(majority.text,/Zona A indicativa.*D 33/);
assert(!majority.zone);
env.fetch=async()=>({ok:true,text:async()=>read().replace('"A":','"X":')});
vm.runInContext("lpLxData=null",env);
assert.match((await run(b)).text,/por confirmar/);
console.log('Lisboa · A–D, fronteira, exterior, planos, faixa entre A e C, empate, maioria, cobertura parcial e ficheiro alterado verificados.');
