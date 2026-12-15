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
const results=await Promise.all(cases.map(async c=>{let step='SIG municipal';try{const inv=JSON.parse(await fs.readFile('data/'+c.file,'utf8'));const url=new URL(inv.source+'/query');for(const [k,v] of Object.entries({objectIds:c.id,outFields:c.fields,returnGeometry:'true',outSR:4326,f:'json'}))url.searchParams.set(k,v);
const geo=await json(url);if(geo.features?.length!==1)throw Error('Objeto não inequívoco');const f=geo.features[0];const pt=sample(f.geometry?.rings||[]);step='CRUS DGT';const u=new URL(catalog.source);const e=0.00001;u.searchParams.set('bbox',[pt[0]-e,pt[1]-e,pt[0]+e,pt[1]+e].join(','));u.searchParams.set('limit','100');u.searchParams.set('f','json');const crus=await json(u);
const matches=(crus.features||[]).filter(f=>{const g=f.geometry;if(g?.type==='Polygon')return covers(pt,g.coordinates);if(g?.type==='MultiPolygon')return g.coordinates.some(x=>covers(pt,x));return false;});
return {municipio:c.municipio,id:c.id,status:matches.length===1?'ponto_e_classe_verificados':matches.length?'sobreposicao_por_resolver':'sem_intersecao_confirmada',pt,attributes:f.attributes,crus:matches.map(f=>f.properties),limitations:'Apenas ponto no perímetro de loteamento. Não valida lote, título, condicionantes nem edificabilidade.'};
}catch(e){return {municipio:c.municipio,id:c.id,status:'nao_verificado',step,error:String(e.message||e)};}}));
console.log(JSON.stringify({checkedAt:new Date().toISOString(),results},null,2));
if(results.some(r=>r.status!=='ponto_e_classe_verificados'))process.exitCode=1;
