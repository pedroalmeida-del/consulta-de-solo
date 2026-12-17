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

async function open(delay){
  const context=await browser.newContext({ignoreHTTPSErrors:!!proxy}),page=await context.newPage();
  let officialCalls=0;
  await page.route(fire,async route=>{officialCalls++;await new Promise(r=>setTimeout(r,officialCalls===1?delay:0));await route.fulfill({json:extra,headers:{'access-control-allow-origin':'*'}}).catch(()=>{});});
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#aml-coord',{state:'attached'});
  return {context,page,calls:()=>officialCalls};
}
const auditLine=page=>page.locator('.lp-audit li').filter({hasText:label});

// 1. Ponto: a cópia responde primeiro; o oficial chega 3 s depois com um elemento que a cópia não tem.
{
  const {context,page}=await open(3000);
  await page.evaluate(v=>{document.getElementById('aml-coord').value=v;document.getElementById('aml-search').requestSubmit();},lat+', '+lng);
  await auditLine(page).filter({hasText:/cópia de \d\d\/\d\d\/\d{4}/}).waitFor({state:'attached',timeout:60000});
  await auditLine(page).filter({hasText:'a cópia difere do serviço oficial, por confirmar'}).waitFor({state:'attached',timeout:20000});
  console.log('Ponto: divergência tardia sinalizada ·',(await auditLine(page).textContent()).trim());
  await context.close();
}
// 2. Perímetro: o oficial desmente a cópia dentro do prazo de confirmação; a camada é lida de novo no oficial.
{
  const {context,page,calls}=await open(3000);
  await page.locator('#lp-import-file').setInputFiles({name:'terreno.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[square]}}))});
  const result=page.locator('#aml-area-results');
  await result.getByText(/Análise|Incidências no terreno/).first().waitFor({state:'attached',timeout:60000});
  await result.locator('.lp-land-hits').getByText(label).first().waitFor({state:'attached',timeout:90000});
  assert.ok(calls()>=2,'a camada devia ter sido lida de novo no serviço oficial');
  assert.doesNotMatch(await result.locator('.lp-area-audit + p.lp-note').innerText().catch(()=>''),/incêndio/i);
  console.log('Perímetro: oficial desmentiu a cópia e a incidência oficial entrou na ficha · pedidos ao oficial:',calls());
  await context.close();
}
// 3. Perímetro: o oficial só chega depois do prazo; a camada fica por confirmar e o aviso aparece.
{
  const {context,page}=await open(11000);
  await page.locator('#lp-import-file').setInputFiles({name:'terreno.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[square]}}))});
  const note=page.locator('#aml-area-results p.lp-note').filter({hasText:'a cópia difere do serviço oficial'});
  await note.waitFor({state:'attached',timeout:120000});
  console.log('Perímetro: divergência depois do prazo sinalizada ·',(await note.textContent()).trim());
  await context.close();
}
await browser.close();server.close();
console.log('Cartografia própria: prova com rede real concluída.');
