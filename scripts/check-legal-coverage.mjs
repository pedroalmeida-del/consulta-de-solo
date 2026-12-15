import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const parse=new Function(html.slice(html.indexOf('// LP_ARTICLE_LINKS_START'),html.indexOf('// LP_ARTICLE_LINKS_END'))+'\nreturn lpArticleRefs;')();
const get=(p)=>JSON.parse(fs.readFileSync(p,'utf8').split(' = ')[1].replace(/;\s*$/,''));
const direct=get('data/legal-article-index.js'),local=get('data/legal-local-index.js');
for(const [id,refs] of Object.entries(local)){
 const d=JSON.parse(fs.readFileSync('data/legal-sections/'+id+'.json','utf8'));
 assert(d.source.endsWith('/'+id));
 for(const k of Object.keys(refs)){const art=d.articles[k.split('/')[0]],i=art?.positions[k];assert(Number.isInteger(i)&&i>=0&&i<art.lines.length,'Broken local reference '+id+' '+k);}
}
const rows=JSON.parse(fs.readFileSync('data/aml-pdm-parameter-rules.json','utf8')).rules;
const total={rules:rows.length,references:0,direct:0,local:0,unlocated:0,completeRules:0};const municipalities={},missing=[];
for(const r of rows){
 const id=r.source.split('/').pop(),refs=parse('art. '+r.article).map(x=>[x.article,x.paragraph,x.letter].filter(Boolean).join('/'));let complete=refs.length>0;
 const m=municipalities[r.municipio]??={references:0,direct:0,local:0,unlocated:0};
 for(const ref of refs){const status=direct[id]?.[ref]?'direct':local[id]?.[ref]?'local':'unlocated';total.references++;m.references++;total[status]++;m[status]++;if(status==='unlocated'){complete=false;missing.push({municipio:r.municipio,source:r.source,article:r.article,ref});}}
 if(complete)total.completeRules++;
}
const report={total,municipalities,missing};
fs.writeFileSync('data/legal-reference-coverage.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({total,municipalities},null,2));
