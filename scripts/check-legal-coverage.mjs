import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const readIndex=p=>JSON.parse(fs.readFileSync(p,'utf8').split(' = ')[1].replace(/;\s*$/,''));
const direct=readIndex('data/legal-article-index.js'),local=readIndex('data/legal-local-index.js');
const src=html.slice(html.indexOf('// LP_ARTICLE_LINKS_START'),html.indexOf('// LP_ARTICLE_LINKS_END'));
const engine=new Function('LP_LEGAL_ARTICLE_INDEX','LP_LEGAL_LOCAL_INDEX','document',src+'\nreturn {refs:lpArticleRefs,target:lpArticleTarget};')(direct,local,{baseURI:'https://example.invalid/consulta-de-solo/'});
for(const [id,refs] of Object.entries(local)){
 const d=JSON.parse(fs.readFileSync('data/legal-sections/'+id+'.json','utf8'));
 assert(d.source.endsWith('/'+id));
 for(const k of Object.keys(refs)){const art=d.articles[k.split('/')[0]],i=art?.positions[k];assert(Number.isInteger(i)&&i>=0&&i<art.lines.length,'Broken local reference '+id+' '+k);}
}
const rows=JSON.parse(fs.readFileSync('data/aml-pdm-parameter-rules.json','utf8')).rules;
const total={rules:rows.length,references:0,direct:0,local:0,manual:0,unlocated:0,completeRules:0};const municipalities={},missing=[];
for(const r of rows){
 const id=r.source.split('/').pop(),refs=engine.refs('art. '+r.article);let complete=refs.length>0;
 const m=municipalities[r.municipio]??={references:0,direct:0,local:0,manual:0,unlocated:0};
 for(const ref of refs){
  const key=[ref.article,ref.paragraph,ref.letter].filter(Boolean).join('/');
  const target=engine.target(r.source,ref.article,ref.paragraph,ref.letter);
  const targetUrl=target?new URL(target.url):null;
  const targetId=targetUrl?.pathname.split('/').pop();
  let status='unlocated';
  if(target?.level==='verified-text'){
   assert(targetUrl.hostname==='diariodarepublica.pt'&&targetUrl.hash.includes(':~:text='),'Unexpected official destination');
   assert(targetId===id||(id==='14820-2020-143886396'&&key==='20-A'&&targetId==='17956-2018-117228431'),'Unexpected cross-diploma target');
   status=direct[targetId]?.[key]?'direct':'manual';
  } else if(target?.level==='verified-local'){
   assert(targetUrl.searchParams.get('doc')===id&&targetUrl.searchParams.get('ref')===key&&local[id]?.[key],'Wrong excerpt destination');
   status='local';
  }
  total.references++;m.references++;total[status]++;m[status]++;
  if(status==='unlocated'){complete=false;missing.push({municipio:r.municipio,source:r.source,article:r.article,ref:key});}
 }
 if(complete)total.completeRules++;
}
const report={scope:'232 additional structured rules; explicit references, not all PDM provisions or legal applicability',total,municipalities,missing};
if(!process.argv.includes('--no-write'))fs.writeFileSync('data/legal-reference-coverage.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({total,municipalities,missing},null,2));
if(process.argv.includes('--require-complete'))assert.equal(total.unlocated,0,'Unlocated explicit catalog references');
