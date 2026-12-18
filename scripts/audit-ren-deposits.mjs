// Consulta pública do catálogo SNIT. Não guarda geometrias nem pressupõe cobertura pela existência de um ZIP.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const host='https://snit-sgt.dgterritorio.gov.pt';
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const inventory=key=>JSON.parse(html.match(new RegExp('const '+key+' = (.*);'))[1]);
const names={...inventory('lpRenReview'),...inventory('lpRenOnlyAreas'),...inventory('lpRenMunicipalVector')};
const verify=process.argv.includes('--verify');
const requested=process.argv.slice(2).filter(s=>s!=='--verify');
const ids=requested.length?[...new Set(requested)]:Object.keys(names);
assert(ids.every(id=>Object.hasOwn(names,id)),'Indique códigos de concelhos do inventário REN.');
const known={
  "03.11.07/REN/02/2025/64": "4e0cf1469d9b9a5ec7400a484e98275f63de5dbd8b459daad73c899123cb201e",
  "03.11.11/REN/10/2025/18": "71107d6c02dd1336d694b8823c6d5639b6f201f16c4092e1031466fd582a3015",
  "03.15.12/REN/22/2024/5": "b67721cd1379ea8742ec682cc60ee5ff6d291f87b00716c906c080a9a88e1644"
};
async function get(url,options={}){
  const r=await fetch(url,{signal:AbortSignal.timeout(45000),redirect:'error',...options});
  if(!r.ok)throw Error('HTTP '+r.status);
  return r;
}
const regionsMunicipalities=await (await get(host+'/api/Instrument/GetRegionsAndMunicipalitiesAsync')).json();
for(const id of ids){
  try{
    const body=JSON.stringify({regionsMunicipalities,regionsMunicipalitiesSelected:[id],allRegionsMunicipalitiesSelected:false,typesSelected:[],allTypesSelected:false,statusSelected:1});
    const rows=await (await get(host+'/api/Easement/GetEasementsAsync',{method:'POST',headers:{'Content-Type':'application/json'},body})).json();
    assert(Array.isArray(rows));
    const deposits=[];
    for(const row of rows)for(const d of row.listDynamic||[]){
      const urls=new Set((d.listElements||[]).flatMap(el=>(el.fileJSON||[]).map(f=>f.fileURL)).filter(Boolean));
      for(const url of urls){
        assert(url.startsWith(host+'/SNIT/Ficheiros/AcessoSimples/')&&new URL(url).origin===host);
        const item={id:d.idDeposito,act:d.pubDR,url};
        if(verify&&known[item.id]){
          const bytes=Buffer.from(await (await get(url)).arrayBuffer());
          item.sha256=createHash('sha256').update(bytes).digest('hex');
          assert.equal(item.sha256,known[item.id],'Conteúdo alterado. Rever o depósito '+item.id);
        }
        deposits.push(item);
      }
    }
    console.log(JSON.stringify({id,municipio:names[id],records:rows.length,deposits}));
    if(verify)for(const key of Object.keys(known).filter(k=>k.slice(3,8).replace('.','')===id)){
      assert(deposits.some(d=>d.id===key&&d.sha256),'Depósito não verificado '+key);
    }
  }catch(error){console.error(id,error.message);process.exitCode=1;}
}
