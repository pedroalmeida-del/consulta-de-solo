#!/usr/bin/env node
// Prova com rede real (fora do CI): a cópia própria serve quando o serviço oficial demora,
// e uma divergência posterior do oficial fica sinalizada no ponto, no perímetro e na ficha.
// Uso: node scripts/test-cartografia-live.mjs   (HTTPS_PROXY opcional)
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';

const types={'.html':'text/html; charset=utf-8','.json':'application/json','.geojson':'application/geo+json','.js':'text/javascript'};
const server=http.createServer((req,res)=>{
  const file=path.join(process.cwd(),decodeURIComponent(new URL(req.url,'http://x').pathname).replace(/^\/$/,'/index.html'));
  if(!file.startsWith(process.cwd())||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const browser=await chromium.launch(proxy?{proxy:{server:proxy,bypass:'127.0.0.1,localhost'}}:{});
const lng=-9.172908861034411,lat=38.80937015457006,d=.0002,label='Perigosidade de incêndio rural — 2025';
const square=[[lng-d,lat-d],[lng+d,lat-d],[lng+d,lat+d],[lng-d,lat+d],[lng-d,lat-d]];
const extra={type:'FeatureCollection',features:[{type:'Feature',properties:{OBJECTID:999999,Classe:'Muito Alta'},geometry:{type:'Polygon',coordinates:[square]}}]};
const fire=/cm-loures\.pt\/.*PDM_Condicionantes_2025_WMS\/MapServer\/106\/query/;
const other=/cm-loures\.pt\/.*PDM_Ordenamento_2023_WMS\/MapServer\/61\/query/;
const cors={'access-control-allow-origin':'*'};

// Um elemento real da cópia (e um ponto no seu interior) para simular um oficial igual ou com um atributo alterado.
const mdir=path.join(process.cwd(),'data/cartografia/loures/incendio-rural');
const inside=(ring,x,y)=>{let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++)if((ring[i][1]>y)!==(ring[j][1]>y)&&x<(ring[j][0]-ring[i][0])*(y-ring[i][1])/(ring[j][1]-ring[i][1])+ring[i][0])c=!c;return c;};
function realFeature(){
  for(const key of JSON.parse(fs.readFileSync(path.join(mdir,'index.json'))).calc){
    for(const f of JSON.parse(fs.readFileSync(path.join(mdir,'calc',key+'.geojson'))).features){
      const ring=f.geometry?.type==='Polygon'?f.geometry.coordinates[0]:null;if(!ring||ring.length<5||ring.length>60||f.properties.OBJECTID==null)continue;
      const xs=ring.map(c=>c[0]),ys=ring.map(c=>c[1]),x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;
      if(!inside(ring,x,y))continue;
      const {_fid,...properties}=f.properties;return {feature:{type:'Feature',properties,geometry:f.geometry},x,y};
    }
  }
  throw Error('sem elemento de teste na cópia');
}
const real=realFeature(),rs=.00002;
const tiny=[[real.x-rs,real.y-rs],[real.x+rs,real.y-rs],[real.x+rs,real.y+rs],[real.x-rs,real.y+rs],[real.x-rs,real.y-rs]];
const same={type:'FeatureCollection',features:[real.feature]};
const changed={type:'FeatureCollection',features:[{...real.feature,properties:{...real.feature.properties,Classe:'ATRIBUTO-ALTERADO'}}]};
const file=ring=>({name:'terreno.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[ring]}}))});

// plan: (url, n-ésima chamada à camada) => {delay,body} ou {hang:true}; sem plano para a camada, passa ao serviço real.
async function open(plan){
  const context=await browser.newContext({ignoreHTTPSErrors:!!proxy}),page=await context.newPage(),calls={},done={};
  for(const [name,re] of [['106',fire],['61',other]])await page.route(re,async route=>{
    const n=calls[name]=(calls[name]||0)+1,p=plan[name]?.(n);
    if(!p){await route.continue();return;}
    if(p.hang){await new Promise(r=>setTimeout(r,60000));await route.abort().catch(()=>{});return;}
    await new Promise(r=>setTimeout(r,p.delay||0));done[name]=(done[name]||0)+1;
    await route.fulfill({json:p.body,headers:cors}).catch(()=>{});
  });
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#aml-coord',{state:'attached'});
  return {context,page,calls:()=>calls,done:()=>done};
}
const auditLine=page=>page.locator('.lp-audit li').filter({hasText:label});
const results=page=>page.locator('#aml-area-results');
const finished=page=>results(page).getByText('Ver ficha completa e PDF').first().waitFor({state:'attached',timeout:150000});
const note=page=>results(page).locator('p.lp-note').filter({hasText:/Lido da cópia própria|a cópia difere/});

// 1. Ponto: a cópia responde primeiro; o oficial chega 3 s depois com um elemento que a cópia não tem.
{
  const {context,page}=await open({'106':n=>({delay:n===1?3000:0,body:extra})});
  await page.evaluate(v=>{document.getElementById('aml-coord').value=v;document.getElementById('aml-search').requestSubmit();},lat+', '+lng);
  await auditLine(page).filter({hasText:/cópia de \d\d\/\d\d\/\d{4}/}).waitFor({state:'attached',timeout:60000});
  await auditLine(page).filter({hasText:'a cópia difere do serviço oficial, por confirmar'}).waitFor({state:'attached',timeout:20000});
  console.log('Ponto: divergência tardia sinalizada ·',(await auditLine(page).textContent()).trim());
  await context.close();
}
// 2. Perímetro, oficial bloqueado: a camada só pode vir da cópia.
{
  const {context,page,calls,done}=await open({'106':()=>({hang:true})});
  await page.locator('#lp-import-file').setInputFiles(file(tiny));
  await results(page).locator('.lp-land-hits').getByText(label).first().waitFor({state:'attached',timeout:120000});
  assert.ok(calls()['106']>=1&&!done()['106'],'o oficial devia estar bloqueado');
  const text=await note(page).first().textContent();
  assert.match(text,/Lido da cópia própria de \d\d\/\d\d\/\d{4}/);
  assert.doesNotMatch(text,/difere/);
  console.log('Perímetro: camada servida pela cópia com o oficial bloqueado ·',text.trim());
  await context.close();
}
// 3. Perímetro: o oficial desmente a cópia dentro do prazo; a camada é lida de novo no oficial e não fica marcada como cópia.
{
  const {context,page,calls}=await open({'106':n=>({delay:n===1?3000:0,body:extra})});
  await page.locator('#lp-import-file').setInputFiles(file(square));
  await finished(page);
  assert.ok(calls()['106']>=2,'a camada devia ter sido lida de novo no serviço oficial');
  assert.equal(await note(page).count(),0,'a nota de cópia não devia aparecer');
  console.log('Perímetro: oficial desmentiu a cópia no prazo · pedidos ao oficial:',calls()['106']);
  await context.close();
}
// 4. Perímetro: o oficial devolve o mesmo OBJECTID com um atributo alterado, depois do prazo. A nota persiste e a linha fica marcada.
{
  const {context,page}=await open({'106':n=>n===1?{delay:11000,body:changed}:{body:changed}});
  await page.locator('#lp-import-file').setInputFiles(file(tiny));
  await note(page).filter({hasText:'a cópia difere do serviço oficial'}).waitFor({state:'attached',timeout:120000});
  await finished(page);
  const text=await note(page).first().textContent();
  assert.match(text,/Lido da cópia própria/);assert.match(text,/«[^»]*incêndio[^»]*»: a cópia difere/i);
  const mark=results(page).locator('.lp-land-hits .lp-mirror-mark');
  assert.ok(await mark.count()>=1,'a linha da camada devia ter a marca «PARCIAL · por confirmar»');
  assert.match(await mark.first().textContent(),/PARCIAL · por confirmar/);
  const area=await results(page).textContent();
  const summary=await page.locator('body').textContent();
  assert.match(summary,/Fontes incompletas/);assert.match(summary,/Repetir só as consultas em falta/);
  assert.match(area,new RegExp(label.slice(0,20)));
  console.log('Perímetro: divergência de atributo depois do prazo, nota persistente e linha marcada ·',text.trim().slice(0,200));
  await context.close();
}
// 5. Duas divergências tardias em camadas diferentes: ambas constam, a segunda não substitui a primeira.
{
  const {context,page,calls}=await open({'106':n=>n===1?{delay:11000,body:changed}:{body:changed},'61':n=>n===1?{delay:13000,body:extra}:{body:extra}});
  await page.locator('#lp-import-file').setInputFiles(file(tiny));
  await finished(page);
  await page.waitForFunction(()=>(document.querySelector('#aml-area-results')?.textContent.match(/a cópia difere do serviço oficial/g)||[]).length>=2,null,{timeout:60000}).catch(()=>{});
  const text=await note(page).first().textContent();
  const n=(text.match(/a cópia difere do serviço oficial/g)||[]).length;
  assert.ok(calls()['61'],'a camada 61 não foi consultada neste ponto');
  assert.equal(n,2,'as duas divergências deviam constar: '+text);
  console.log('Perímetro: duas divergências tardias registadas ·',text.trim().slice(0,300));
  await context.close();
}
// 6. REN e RAN nacionais (OGC da DGT) num ponto: cópia como reserva, carta datada, exclusão e concelho sem vetor.
async function srupPoint(lat,lng,{block=false}={}){
  const context=await browser.newContext({ignoreHTTPSErrors:!!proxy}),page=await context.newPage();
  if(block)await page.route(/ogcapi\.dgterritorio\.gov\.pt\/collections\/srup_(ren|ran)/,r=>r.abort());
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#aml-coord',{state:'attached'});
  await page.evaluate(v=>{document.getElementById('aml-coord').value=v;document.getElementById('aml-search').requestSubmit();},lat+', '+lng);
  await page.locator('.lp-audit li').filter({hasText:/^REN — área vetorial — (?!a consultar)/}).waitFor({state:'attached',timeout:90000});
  await page.locator('.lp-audit li').filter({hasText:/^RAN — área vetorial — (?!a consultar)/}).waitFor({state:'attached',timeout:90000});
  const text=sel=>page.locator(sel).allInnerTexts().then(t=>t.join('\n'));
  const out={audit:await page.evaluate(()=>[...document.querySelectorAll('.lp-audit li')].map(e=>e.textContent.trim()).filter(t=>/^(REN|RAN) —/.test(t)).join('\n')),
    preview:await page.evaluate(()=>[...document.querySelectorAll('.lp-hit-preview')].map(e=>e.textContent.trim()).join('\n')),quick:await text('#lp-point-quick')};
  await context.close();return out;
}
{
  const ren=[38.744,-9.418],cartaRe=/carta de 20\/06\/2024 \(Aviso 12668\/2024\/2\)/;
  const blocked=await srupPoint(...ren,{block:true});
  assert.match(blocked.audit,/REN — área vetorial — 1 ocorrência\(s\) · cópia de \d\d\/\d\d\/\d{4}/);assert.match(blocked.preview,cartaRe);
  const live=await srupPoint(...ren);
  assert.match(live.audit,/REN — área vetorial — 1 ocorrência\(s\)$/m);assert.doesNotMatch(live.audit,/REN — área vetorial[^\n]*cópia de/);assert.match(live.preview,cartaRe);
  console.log('REN (Cascais) · oficial bloqueado:',blocked.audit.split('\n')[0],'|',blocked.preview.trim());
  console.log('REN (Cascais) · oficial ativo:',live.audit.split('\n')[0]);
  const exc=await srupPoint(38.75144,-9.39241);
  assert.match(exc.preview,/área excluída da REN \(confirmar a finalidade da exclusão\)/);
  console.log('Área de exclusão (Cascais):',exc.preview.trim());
  for(const [name,lat,lng] of [['Barreiro',38.6633,-9.0722],['Montijo',38.7063,-8.9735]]){
    const r=await srupPoint(lat,lng);
    assert.match(r.audit,/REN — área vetorial — sem resultados · sem carta vetorial oficial: peça a delimitação/);assert.match(r.quick,/REN · sem carta vetorial oficial/);
    console.log(name+':',r.audit.split('\n')[0],'|',r.quick.split('\n').find(l=>/sem carta vetorial oficial/.test(l)));
  }
}
// 7. Perímetro de ~1 ha que toca a REN de Cascais: a área com o oficial bloqueado (cópia) e ativo tem de coincidir (< 1 m²).
async function srupPerimeter(block){
  const context=await browser.newContext({ignoreHTTPSErrors:!!proxy}),page=await context.newPage();
  if(block)await page.route(/ogcapi\.dgterritorio\.gov\.pt\/collections\/srup_(ren|ran)/,r=>r.abort());
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#aml-coord',{state:'attached'});
  const [la,ln,dy,dx]=[38.744,-9.418,.00045,.000575],ring=[[ln-dx,la-dy],[ln+dx,la-dy],[ln+dx,la+dy],[ln-dx,la+dy],[ln-dx,la-dy]];
  await page.locator('#lp-import-file').setInputFiles(file(ring));
  await finished(page);
  const row=results(page).locator('.lp-land-hits .lp-hit-detail,.lp-land-hits .aml-hit').filter({hasText:/^\s*REN — área vetorial/});
  await row.first().waitFor({state:'attached',timeout:30000});
  const t=(await row.first().textContent()).replace(/\s+/g,' ');// textContent junta o título e a área
  const m=t.match(/\)\s*([\d\s.,]+) m²/)||t.match(/REN — área vetorial\s*([\d\s.,]+) m²/);assert.ok(m,'sem área de REN: '+t.slice(0,200));
  const area=parseFloat(m[1].replace(/\s/g,'').replace(/\.(?=\d{3}\b)/g,'').replace(',','.'));
  await context.close();return {area,t:t.slice(0,160)};
}
{
  const blocked=await srupPerimeter(true),live=await srupPerimeter(false);
  assert.ok(blocked.area>0,'REN sem área');
  assert.ok(Math.abs(blocked.area-live.area)<1,'áreas diferentes: '+blocked.area+' vs '+live.area);
  console.log('Perímetro de ~1 ha em REN (Cascais) · cópia:',blocked.area,'m² · oficial:',live.area,'m² ·',live.t);
}
// 8. Perímetro só em área de exclusão: diz «Área excluída da REN», nunca «REN — área vetorial».
{
  const context=await browser.newContext({ignoreHTTPSErrors:!!proxy}),page=await context.newPage();
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#aml-coord',{state:'attached'});
  const [la,ln,e]=[38.75144,-9.39241,.00002];
  await page.locator('#lp-import-file').setInputFiles(file([[ln-e,la-e],[ln+e,la-e],[ln+e,la+e],[ln-e,la+e],[ln-e,la-e]]));
  await finished(page);
  const hits=(await results(page).locator('.lp-land-hits').textContent()).replace(/\s+/g,' ');
  assert.match(hits,/Área excluída da REN[^·]*·.*\d+ m²/);assert.doesNotMatch(hits,/REN — área vetorial/);
  console.log('Perímetro só em exclusão ·',hits.match(/Área excluída da REN.{0,120}/)[0]);
  await context.close();
}
await browser.close();server.close();
console.log('Cartografia própria: prova com rede real concluída.');
