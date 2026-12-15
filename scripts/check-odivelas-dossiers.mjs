// Verificação optativa em rede. A designação é de arquivo e não alimenta a associação espacial.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const inventory=JSON.parse(await readFile(new URL('../data/aml-loteamentos-inventory.json',import.meta.url)));
const rows=inventory.records.filter(r=>r.municipio==='odivelas'&&r.tipo==='Outros loteamentos');
const index=new Map();
async function download(url){
  assert.equal(new URL(url).origin,'https://www.cm-odivelas.pt');
  const res=await fetch(url,{signal:AbortSignal.timeout(30000)});
  assert.equal(res.status,200,url);
  return res;
}
for(const page of new Set(rows.map(r=>r.listing))){
  const html=await (await download(page)).text();
  for(const [,path,name] of html.matchAll(/<a class="folder" href="([^"]*?folders_list_126_folder_id=\d+)">\s*([^<>]+?)\s*<\/a>/g)){
    const url=new URL(path,page).href;
    assert(!index.has(url),'Pasta repetida '+url);
    index.set(url,name.trim());
  }
}
assert(rows.length>0&&index.size===rows.length);
for(const r of rows){
  assert(index.has(r.url),r.url);
  assert.equal(index.get(r.url),r.name,r.url);
  index.delete(r.url);
  if(!r.historical)continue;
  for(const file of r.historical.sources){
    assert(r.documents.some(d=>d.url===file.url));
    const body=await (await download(file.url)).arrayBuffer();
    assert.equal(createHash('sha256').update(new Uint8Array(body)).digest('hex'),file.sha256,'Rever versão de '+file.url);
  }
}
assert.equal(index.size,0);
console.log(rows.length+' pastas municipais conferidas por URL e designação. Verificadas as versões dos documentos transcritos. Vigência e localização não certificadas.');
