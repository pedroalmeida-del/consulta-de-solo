// Verificação periódica das fontes oficiais, sem IA. Compara contagens e datas de edição com a
// referência guardada em data/monitor-fontes.json. Uma falha de rede nunca conta como alteração.
//   node scripts/monitor-fontes.mjs            compara e termina com código 2 se houver alterações
//   node scripts/monitor-fontes.mjs --write    grava a referência depois de integrar as alterações
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const file=new URL('../data/monitor-fontes.json',import.meta.url);
const ogc='https://ogcapi.dgterritorio.gov.pt/collections/';
const municipios=['ALCOCHETE','ALMADA','AMADORA','BARREIRO','CASCAIS','LISBOA','LOURES','MAFRA','MOITA','MONTIJO','ODIVELAS','OEIRAS','PALMELA','SEIXAL','SESIMBRA','SETÚBAL','SINTRA','VILA FRANCA DE XIRA'];
const camadas=[['crus','Classificação do solo (CRUS)'],['srup_ren_areal','REN'],['srup_ran','RAN']];
const arcgis=Object.entries(JSON.parse(readFileSync(new URL('../data/subzonas/manifest.json',import.meta.url),'utf8')))
  .flatMap(([m,x])=>x.fontes.filter(f=>f.kind==='arcgis').map(f=>({id:'subzonas/'+m+'/'+f.id,nome:'Subzonas de '+m+' · '+f.titulo,url:f.url})));
async function json(url){
  for(let i=0;i<3;i++){
    try{
      const r=await fetch(url,{headers:{'User-Agent':'consulta-de-solo-monitor',Accept:'application/json'},signal:AbortSignal.timeout(60000)});
      if(r.ok)return await r.json();
    }catch{}
    await new Promise(r=>setTimeout(r,3000*(i+1)));
  }
  return null;
}
const fontes=[];
for(const m of municipios)for(const [c,nome] of camadas)fontes.push({id:c+'/'+m,nome:nome+' · '+m,
  ler:async()=>{const d=await json(ogc+c+'/items?f=json&limit=1&municipio='+encodeURIComponent(m));return Number.isInteger(d?.numberMatched)?{elementos:d.numberMatched}:null;}});
for(const s of arcgis)fontes.push({id:s.id,nome:s.nome,
  ler:async()=>{const n=await json(s.url+'/query?where=1%3D1&returnCountOnly=true&f=json'),meta=await json(s.url+'?f=json');
    return Number.isInteger(n?.count)?{elementos:n.count,edicao:meta?.editingInfo?.lastEditDate??null}:null;}});
const atual={},falhas=[];
for(let i=0;i<fontes.length;i+=6)await Promise.all(fontes.slice(i,i+6).map(async f=>{const v=await f.ler();if(v)atual[f.id]=v;else falhas.push(f.nome);}));
const antes=existsSync(file)?JSON.parse(readFileSync(file,'utf8')).fontes:{};
if(process.argv.includes('--write')){
  // Uma fonte sem resposta mantém a referência anterior.
  const fontesNovas=Object.fromEntries(fontes.map(f=>[f.id,atual[f.id]??antes[f.id]]).filter(([,v])=>v));
  writeFileSync(file,JSON.stringify({nota:'Referência da verificação automática das fontes. Atualizar com --write depois de integrar as alterações.',fontes:fontesNovas},null,1)+'\n');
  console.log('Referência gravada: '+Object.keys(fontesNovas).length+' fontes'+(falhas.length?' · sem resposta: '+falhas.join('; '):''));
}else{
  const mudou=fontes.filter(f=>atual[f.id]&&antes[f.id]&&JSON.stringify(atual[f.id])!==JSON.stringify(antes[f.id]))
    .map(f=>'- '+f.nome+': '+JSON.stringify(antes[f.id])+' → '+JSON.stringify(atual[f.id]));
  const novas=fontes.filter(f=>atual[f.id]&&!antes[f.id]).map(f=>'- '+f.nome+': sem referência anterior, agora '+JSON.stringify(atual[f.id]));
  console.log(['Fontes verificadas: '+Object.keys(atual).length+' de '+fontes.length+'.',
    mudou.length||novas.length?'\nAlterações a rever:\n'+[...mudou,...novas].join('\n'):'\nSem alterações.',
    falhas.length?'\nSem resposta (não conta como alteração):\n- '+falhas.join('\n- '):''].join(''));
  if(mudou.length||novas.length)process.exitCode=2;
}
