import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {readSrupInventory} from './srup-inventory.mjs';

const read=file=>fs.readFile(new URL('../'+file,import.meta.url),'utf8');
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const {municipalities}=JSON.parse(await read('data/aml-crus-designation-coverage.json'));
const app=JSON.parse((await read('index.html')).match(/const lpRanReview = (\{[^\n]+\});/)[1]);
const dgt='https://ogcapi.dgterritorio.gov.pt/collections/srup_ran/items';
const dgadr='https://www.dgadr.gov.pt/cartografia/reserva-agricola-nacional';
// O serviço RAN não publica o código DTCC. Cruzar os nomes com a lista da DGADR.
const {features,count,pages}=await readSrupInventory(dgt,{requireCode:false});
const response=await fetch(dgadr,{signal:AbortSignal.timeout(25000)});
assert(response.ok,dgadr+' HTTP '+response.status);
const html=await response.text(),downloads=new Map();
for(const name of ['Grande Lisboa','Península de Setúbal']){
  const section=html.split('<h3>'+name+'</h3>')[1]?.split('</div>')[0];
  assert(section,'Rever secção da DGADR '+name);
  for(const [,row] of section.matchAll(/<p>(.*?)<\/p>/gis)){
    const key=norm(row.replace(/<[^>]+>/g,''));
    assert(!downloads.has(key),'Nome repetido na DGADR '+key);
    const url=row.match(/href="([^"]+)"/i)?.[1];
    if(url)assert(url.startsWith('/mediateca/'),'Rever destino DGADR '+key);
    downloads.set(key,url||null);
  }
}
assert.equal(municipalities.length,18);
assert.deepEqual([...downloads.keys()].sort(),municipalities.map(m=>m.municipio).sort());
const gaps={};
for(const {municipio,dtcc} of municipalities){
  const ids=features.filter(p=>norm(p.municipio)===municipio).map(p=>p.fid);
  const download=downloads.get(municipio);
  console.log(municipio,ids,download||'sem ligação');
  assert.equal(!!ids.length,!!download,'Fontes divergentes em '+municipio);
  if(!ids.length)gaps[dtcc]=municipio;
}
console.log(new Date().toISOString(),count+' registos em '+pages+' páginas. Sem registo ou ligação em '+Object.values(gaps).join(', ')+'.');
assert.deepEqual(gaps,app,'Rever cobertura da RAN antes de alterar os avisos.');
