// Public metadata only. Never infer the plan polygon from the WMS map frame.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const file='data/aml-plan-catalog.json';
const catalog=JSON.parse(fs.readFileSync(file,'utf8'));
const folder='test-output/plan-sheets';
const day=new Date().toISOString().slice(0,10);
const refresh=process.argv.includes('--refresh');
const write=process.argv.includes('--write');
const readTag=(xml,name)=>xml.match(new RegExp('<'+name+'>([^<]+)</'+name+'>'))?.[1]?.trim();
function parse(xml,rec,date){
  assert(xml.length<2e6 && xml.includes('<WMS_Capabilities version="1.3.0"') && xml.includes('</WMS_Capabilities>'));
  const root=xml.match(/<Layer>([\s\S]+?)<Layer\b/)[1];
  assert(root.includes('<CRS>EPSG:3857</CRS>')&&xml.includes('<Format>image/png</Format>'));
  assert(xml.toLowerCase().includes(new URL(rec.endpoint).pathname.split('/')[1].toLowerCase()));
  const bbox=['westBoundLongitude','southBoundLatitude','eastBoundLongitude','northBoundLatitude'].map(tag=>Number(readTag(root,tag)));
  const [w,s,e,n]=bbox;
  assert(-10<w&&w<e&&e<-8&&37.8<s&&s<n&&n<39.4);
  const names=[...xml.matchAll(/<Layer\b[^>]*>\s*<Name>([^<]+)<\/Name>\s*<Title>([^<]+)<\/Title>/g)]
    .map(([,name,title])=>[name,title.replaceAll('&amp;','&')])
    .filter(([name,title])=>name.length<180&&!/[?#&"<>]/.test(name)&&/limite do igt|implantação|síntese|zonamento|condicionantes/i.test(title));
  assert(names.length&&new Set(names.map(x=>x[0])).size===names.length);
  return {date,bbox,layers:names,sha256:createHash('sha256').update(xml).digest('hex')};
}
if(refresh)fs.mkdirSync(folder,{recursive:true});
let checked=0;
for(const r of catalog.records){
  assert(/^[0-9a-f-]{36}$/i.test(r.id));
  assert(/^https:\/\/servicos\.dgterritorio\.pt\/sdisnitwms(pp|pu)\d?_\d+_\d+_\d+\/wmservice\.aspx$/i.test(r.endpoint));
  const path=folder+'/'+r.id+'.xml';
  try{
    if(refresh){
      await new Promise(resolve=>setTimeout(resolve,750));
      const response=await fetch(r.endpoint+'?service=WMS&request=GetCapabilities&version=1.3.0',{signal:AbortSignal.timeout(25000)});
      assert(response.ok);
      fs.writeFileSync(path,await response.text());
    }
    const xml=fs.readFileSync(path,'utf8');
    const sheet=parse(xml,r,fs.statSync(path).mtime.toISOString().slice(0,10));
    assert(sheet.date<=day);
    if(write)r.sheet=sheet;
    else assert.deepEqual(r.sheet,sheet);
    checked++;
  }catch(error){
    console.error(r.municipio,r.code,String(error.message).slice(0,115));
    if(!write||r.sheet)process.exitCode=1;
  }
}
if(write&&checked&&!process.exitCode)fs.writeFileSync(file,JSON.stringify(catalog));
console.log({checked,total:catalog.records.length});
