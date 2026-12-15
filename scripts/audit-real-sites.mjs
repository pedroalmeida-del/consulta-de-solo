import fs from 'node:fs/promises';
// Read-only audit: public planning polygons, not cadastral ownership or an individual lot.
const cases=[{municipio:'palmela',id:1214,file:'palmela-loteamentos-sig.json',fields:'objectid,nprocesso,numalvara,alteracoes'},{municipio:'seixal',id:4228,file:'seixal-loteamentos-sig.json',fields:'OBJECTID,id_lot,alvara,ano_alvara'}];
const catalog=JSON.parse(await fs.readFile('data/aml-crus-designation-coverage.json','utf8'));
async function json(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{accept:'application/json, application/geo+json'}});
 if(!r.ok)throw Error('HTTP '+r.status);
 const v=await r.json();if(v.error)throw Error(JSON.stringify(v.error).slice(0,200));return v;
}
function inside(p,ring){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
function covers(p,rings){return rings.reduce((n,r)=>n+Number(inside(p,r)),0)%2===1;}
function sample(rings){const all=rings.flat();const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);const lo=[Math.min(...xs),Math.min(...ys)],hi=[Math.max(...xs),Math.max(...ys)];if(!lo.every(Number.isFinite)||!hi.every(Number.isFinite)||lo[0]<-10||hi[0]>-8||lo[1]<37||hi[1]>40)throw Error('Geometria inesperada; confirmar CRS');let best=null,score=-1;for(let i=1;i<20;i++)for(let j=1;j<20;j++){const p=[lo[0]+(hi[0]-lo[0])*i/20,lo[1]+(hi[1]-lo[1])*j/20];if(!covers(p,rings))continue;const s=Math.min(...all.map(q=>Math.hypot(q[0]-p[0],q[1]-p[1])));if(s>score){best=p;score=s;}}if(!best)throw Error('Sem ponto interior verificado');return best;}
const only=process.argv.find(v=>v.startsWith('--only='))?.slice(7).split(',').map(s=>s.trim());
const results=await Promise.all((only?[]:cases).map(async c=>{let step='SIG municipal';try{const inv=JSON.parse(await fs.readFile('data/'+c.file,'utf8'));const url=new URL(inv.source+'/query');for(const [k,v] of Object.entries({objectIds:c.id,outFields:c.fields,returnGeometry:'true',outSR:4326,f:'json'}))url.searchParams.set(k,v);
const geo=await json(url);if(geo.features?.length!==1)throw Error('Objeto não inequívoco');const f=geo.features[0];const pt=sample(f.geometry?.rings||[]);step='CRUS DGT';const u=new URL(catalog.source);const e=0.00001;u.searchParams.set('bbox',[pt[0]-e,pt[1]-e,pt[0]+e,pt[1]+e].join(','));u.searchParams.set('limit','100');u.searchParams.set('f','json');const crus=await json(u);
if(partial(crus,100))throw Error('Cobertura parcial da classificação CRUS');
const matches=crus.features.filter(f=>{const g=f.geometry;if(g?.type==='Polygon')return covers(pt,g.coordinates);if(g?.type==='MultiPolygon')return g.coordinates.some(x=>covers(pt,x));return false;});
return {municipio:c.municipio,id:c.id,status:matches.length===1?'ponto_e_classe_verificados':matches.length?'sobreposicao_por_resolver':'sem_intersecao_confirmada',pt,attributes:f.attributes,crus:matches.map(f=>f.properties),limitations:'Apenas ponto no perímetro de loteamento. Não valida lote, título, condicionantes nem edificabilidade.'};
}catch(e){return {municipio:c.municipio,id:c.id,status:'nao_verificado',step,error:String(e.message||e)};}}));

// Independently sample one current public zoning polygon per municipality.
// These are verified geographic samples, not cadastral parcels.
const review=JSON.parse(await fs.readFile('data/aml-interpretation-review.json','utf8'));
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[–—-]/g,' ').replace(/\s+/g,' ').trim();
const getRings=g=>g?.type==='Polygon'?[g.coordinates]:g?.type==='MultiPolygon'?g.coordinates:[];
const contains=(g,p)=>getRings(g).some(r=>covers(p,r));
function partial(data,limit){
 return !Array.isArray(data.features)||data.features.length>=limit||
   (data.links||[]).some(l=>l.rel==='next')||Number(data.numberMatched)>data.features.length||
   data.features.some(f=>!['Polygon','MultiPolygon'].includes(f.geometry?.type));
}
async function getExample(entry){
 const mu=catalog.municipalities.find(x=>x.municipio===entry.municipio);
 // Recheck the same point with one spatial query. Never silently replace a changed site.
 if(!process.argv.includes('--discover')){
   const saved=review.spatialSample.results.find(x=>x.municipio===entry.municipio);
   if(!saved)throw Error('Falta o ponto do piloto');
   const [x,y]=saved.pt,e=.00001,q=new URL(catalog.source);
   q.searchParams.set('bbox',[x-e,y-e,x+e,y+e].join(','));
   q.searchParams.set('limit','50');q.searchParams.set('f','json');
   const z=await json(q);
   if(partial(z,50))throw Error('Resposta CRUS incompleta');
   const hits=z.features.filter(f=>contains(f.geometry,saved.pt));
   if(hits.length!==1)throw Error('Interseções encontradas no ponto: '+hits.length);
   const p=hits[0].properties;
   if(String(p.dtcc)!==mu.dtcc||normalize(p.designacao_no_plano)!==normalize(entry.designation)
     ||p.fid!==saved.fid||p.data_pub_origem!==saved.sourceDate
     ||(saved.classe&&p.classe_2021!==saved.classe)||(saved.categoria&&p.categoria_2021!==saved.categoria)){
     throw Error('A amostra CRUS mudou. Rever geometria, classe, data e designação.');
   }
   return {...saved,classe:p.classe_2021,categoria:p.categoria_2021};
 }
 const u=new URL(catalog.source);
 u.searchParams.set('dtcc',mu.dtcc);u.searchParams.set('designacao_no_plano',entry.designation);u.searchParams.set('limit','10');u.searchParams.set('f','json');
 let features=[];
 try{const x=await json(u);features=(x.features||[]).filter(f=>String(f.properties?.dtcc)===mu.dtcc&&normalize(f.properties?.designacao_no_plano)===normalize(entry.designation));}catch{}
 // Do not assume the API respects the attribute filters; always validate returned properties.
 if(!features.length){const v=new URL(catalog.source);v.searchParams.set('dtcc',mu.dtcc);v.searchParams.set('limit','50');v.searchParams.set('f','json');const x=await json(v);features=(x.features||[]).filter(f=>String(f.properties?.dtcc)===mu.dtcc&&normalize(f.properties?.designacao_no_plano)===normalize(entry.designation));}
 if(!features.length)throw Error('Designação de referência não devolvida pela pesquisa limitada');
 for(const f of features){for(const rings of getRings(f.geometry)){let pt;try{pt=sample(rings);}catch{continue;}if(!contains(f.geometry,pt))continue;
   const q=new URL(catalog.source),e=.00001;q.searchParams.set('bbox',[pt[0]-e,pt[1]-e,pt[0]+e,pt[1]+e].join(','));q.searchParams.set('limit','50');q.searchParams.set('f','json');const z=await json(q);
   const hits=(z.features||[]).filter(g=>contains(g.geometry,pt));
   if(partial(z,50))continue;
   if(hits.length!==1||String(hits[0].properties?.dtcc)!==mu.dtcc||normalize(hits[0].properties?.designacao_no_plano)!==normalize(entry.designation))continue;
   const p=hits[0].properties;
   return {municipio:entry.municipio,status:'classe_verificada',pt,fid:p.fid,designation:p.designacao_no_plano,sourceDate:p.data_pub_origem,classe:p.classe_2021,categoria:p.categoria_2021,article:entry.article,source:entry.source};
 }}
 throw Error('Sem ponto inequívoco na amostra');
}
const municipalityResults=[];
const selected=review.municipalities.filter(e=>!only||only.includes(e.municipio));
if(only&&selected.length!==only.length)throw Error('Nome de município desconhecido ou repetido');
for(const entry of selected){
 if(municipalityResults.length)await new Promise(resolve=>setTimeout(resolve,1500));
 try{municipalityResults.push(await getExample(entry));}
 catch(e){municipalityResults.push({municipio:entry.municipio,status:'nao_verificado',error:String(e.message||e)});}
}
console.log(JSON.stringify({checkedAt:new Date().toISOString(),results,municipalityResults,verifiedMunicipalities:municipalityResults.filter(x=>x.status==='classe_verificada').length},null,2));
if(results.some(r=>r.status!=='ponto_e_classe_verificados')||municipalityResults.some(r=>r.status!=='classe_verificada'))process.exitCode=1;
