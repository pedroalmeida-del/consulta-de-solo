import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
// Official provisions can themselves contain formulas with " = ".
function parseIndex(source){
 const match=source.match(/^(?:\/\*[^]*?\*\/\s*)?const LP_LEGAL_(?:ARTICLE|LOCAL)_INDEX\s*=\s*(\{[^]*\});\s*$/);
 assert(match,'Invalid legal index declaration');
 return JSON.parse(match[1]);
}
assert.equal(parseIndex('const LP_LEGAL_ARTICLE_INDEX = {"1":"I = A / B"};')['1'],'I = A / B');
const readIndex=p=>parseIndex(fs.readFileSync(p,'utf8'));
const direct=readIndex('data/legal-article-index.js'),local=readIndex('data/legal-local-index.js');
const src=html.slice(html.indexOf('// LP_ARTICLE_LINKS_START'),html.indexOf('// LP_ARTICLE_LINKS_END'));
const doc={baseURI:'https://example.invalid/consulta-de-solo/',createTextNode:textContent=>({nodeType:3,textContent}),createElement:()=>({dataset:{},textContent:''})};
const engine=new Function('LP_LEGAL_ARTICLE_INDEX','LP_LEGAL_LOCAL_INDEX','document',src+'\nreturn {refs:lpArticleRefs,present:lpPresentationRefs,target:lpArticleTarget,single:lpSingleArticle,inline:lpInlineArticle,promote:lpPromoteLegalSource};')(direct,local,doc);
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
const report={scope:rows.length+' additional structured rules; explicit references, not all PDM provisions or legal applicability',total,municipalities,missing};
if(!process.argv.includes('--no-write'))fs.writeFileSync('data/legal-reference-coverage.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({total,municipalities,missing},null,2));
if(process.argv.includes('--require-complete')){
 assert(rows.length>0,'Empty legal catalog');
 assert.equal(total.unlocated,0,'Unlocated explicit catalog references');
 assert.equal(total.completeRules,rows.length,'Rule without a readable article reference');
}

 // Presentation regression: one combined link targets the most specific verified provision.
const setubal='https://diariodarepublica.pt/dr/detalhe/aviso/24171-2026-1175177087';
const key=r=>[r.article,r.paragraph,r.letter].filter(Boolean).join('/');
for(const [content,scope,expected] of [
 ['art. 123.º, n.º 4',null,['123/4']],
 ['art. 123.º, n.º 15',null,['123/15']],
 ['art. 123.º, n.º 6–7',null,['123/6','123/7']],
 ['Alinhamento frontal (n.º 3)','123',['123/3']],
 ['Sem índice geral; ver condição do n.º 9','123',['123/9']],
 ['alínea b) do n.º 4 do artigo 123.º',null,['123/4/b']],
 ['art. 123.º, n.º 4, alínea b)',null,['123/4/b']],
 ['artigos 120.º e 123.º',null,['120','123']],
 ['art. 123.º; art. 143.º',null,['123','143']],
 ['n.º 3',null,[]],
 ['N.º máximo de pisos','123',[]]
]){
 const refs=engine.present(content,scope);
 assert.deepEqual(refs.map(key),expected,content);
 const node={textContent:content,querySelector:()=>null,replaceChildren(...children){this.children=children;}};
 engine.inline(node,{source:setubal,article:scope});
 const anchors=(node.children||[]).filter(n=>n.href);
 assert.equal(anchors.length,expected.length,content+' — number of clickable destinations');
 for(let i=0;i<anchors.length;i++){
  const r=refs[i],t=engine.target(setubal,r.article,r.paragraph,r.letter);
  assert( ['verified-text','verified-local'].includes(t.level),content);
  assert.equal(anchors[i].href,t.url,content);
  assert.equal(anchors[i].textContent,content.slice(r.start,r.end),content);
 }
 if(node.children)assert.equal(node.children.map(n=>n.textContent).join(''),content,'Text changed');
}
assert.equal(engine.single('123'), '123');
assert.equal(engine.single('110–111'),null);
assert.equal(engine.single('95.º e 115.º'),null);
// Distinct articles stay distinct across the additional catalogue. No grouped citation may regress to a fallback.
let presented=0;
for(const r of rows)for(const ref of engine.present('art. '+r.article)){
 const target=engine.target(r.source,ref.article,ref.paragraph,ref.letter);
 assert(['verified-text','verified-local'].includes(target?.level),'Unlocated presented reference '+r.id+' '+key(ref));
 presented++;
}
assert(presented<total.references,'No grouping occurred');
assert.match(html,/\.lp-rule-card a\.lp-article-link,\.lp-rule-card a\.lp-legal-document\{display:inline;margin:0/,'Legal links must stay inline');
console.log('Presentation: '+presented+' links, all located, 11 explicit regression cases.');

 // The actual Setúbal central/housing cards now carry specific references on all displayed parameters.
const setubalMatch=html.match(/const lpSetubal2026References=(\[.*?\]);\r?\n/);
assert(setubalMatch,'Catálogo de parâmetros de Setúbal não encontrado');
const setubalData=JSON.parse(setubalMatch[1]);
let setubalRows=0,setubalLinks=0;
for(const r of setubalData.filter(r=>['120','123'].includes(r.article))){
 for(const [key,value,label] of r.metrics){
  const refs=engine.present(label||key,r.article);
  assert(refs.length,'Missing row citation '+r.label+' '+key);
  for(const ref of refs){
   const t=engine.target(setubal,ref.article,ref.paragraph,ref.letter);
   assert(['verified-text','verified-local'].includes(t?.level),'Unlocated Setúbal parameter '+r.label+' '+key+' '+[ref.article,ref.paragraph,ref.letter].filter(Boolean).join('/'));
   setubalLinks++;
  }
  if(key==='Impermeabilização máxima')assert.equal(value,'70%','Citation must not change the calculation value');
  setubalRows++;
 }
}
assert(setubalRows>=66);
console.log('Setúbal: '+setubalRows+' parameters, '+setubalLinks+' located citations.');
