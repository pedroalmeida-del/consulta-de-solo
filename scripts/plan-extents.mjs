// The geographic index narrows sheet suggestions only. It is not a plan boundary.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const file='data/aml-plan-catalog.json',catalog=JSON.parse(await readFile(file,'utf8'));
const records=catalog.records.filter(r=>r.sheet);
const base='https://snit-sgt.dgterritorio.gov.pt/api/Instrument/';
const source=base+'GetInstrumentsAsync';
const regionsMunicipalitiesSelected=['1105','1106','1107','1109','1110','1111','1114','1115','1116','1502','1503','1504','1506','1507','1508','1510','1511','1512'];
const cache='test-output/aml-plan-extents.json';
async function json(url,options={}){
  const res=await fetch(url,{...options,signal:AbortSignal.timeout(90000)});
  assert(res.ok,String(res.status));return res.json();
}
if(process.argv.includes('--refresh')){
  const regionsMunicipalities=await json(base+'GetRegionsAndMunicipalitiesAsync');
  const body=JSON.stringify({regionsMunicipalities,regionsMunicipalitiesSelected,allRegionsMunicipalitiesSelected:false,typesSelected:[6,7],allTypesSelected:false,statusSelected:1});
  const result=await json(source,{method:'POST',headers:{'Content-Type':'application/json'},body});
  assert(Array.isArray(result)&&result.length>0);
  const rows=result.map(({idigt,type,status,listMunicipality,xMin,yMin,xMax,yMax})=>({
    code:String(idigt),type,status,cities:listMunicipality.map(c=>String(c.dtcc)),bbox:[xMin,yMin,xMax,yMax]
  }));
  await writeFile(cache,JSON.stringify({date:new Date().toISOString().slice(0,10),rows}));
}
const {date,rows}=JSON.parse(await readFile(cache,'utf8'));
const write=process.argv.includes('--write');
const missing=[];
for(const r of records){
  const city=r.endpoint.match(/_(\d{4})_/)[1];
  const matches=rows.filter(x=>x.code===r.code&&x.type===r.type&&x.status===1&&x.cities.includes(city));
  const box=matches.length===1&&matches[0].bbox;
  const [a,b,c,d]=r.sheet.bbox;
  const [w,s,e,n]=box||[];
  const valid=box&&box.every(Number.isFinite)&&w<e&&s<n&&w>=a-.0001&&s>=b-.0001&&e<=c+.0001&&n<=d+.0001;
  if(!valid)missing.push(r.code);
  const extent=valid?box:undefined;
  if(write){if(extent)r.instrumentBbox=extent;else delete r.instrumentBbox;}
  else assert.deepEqual(r.instrumentBbox,extent,r.code);
}
const index={source,date,typesSelected:[6,7],statusSelected:1,regionsMunicipalitiesSelected};
if(write){
  assert(missing.length===0,'Review missing or inconsistent plans before updating: '+missing.join(', '));
  catalog.instrumentIndex=index;
  await writeFile(file,JSON.stringify(catalog));
}else assert.deepEqual(catalog.instrumentIndex,index);
console.log({date,returned:rows.length,matched:records.length-missing.length,missing});
