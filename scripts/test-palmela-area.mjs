// Public operation perimeter, not a property. Live geometry, local replay in the file-import UI.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as turf from '@turf/turf';
import {openAmlBrowser,amlFixtures} from './test-aml-browser.mjs';
const get=async url=>{
  const res=await fetch(url,{signal:AbortSignal.timeout(30000)});
  assert(res.ok,'HTTP '+res.status+' '+url);
  const x=await res.json();
  assert.equal(x.type,'FeatureCollection');
  assert(!x.exceededTransferLimit&&!x.properties?.exceededTransferLimit);
  assert(!x.links?.some(l=>l.rel==='next')&&!(Number(x.numberMatched)>x.features.length),'Resposta incompleta');
  return x;
};
const source='https://geoportal.cm-palmela.pt/arcgis/rest/services/PlantasLocalizacao/MapServer/4/query';
const municipal=await get(source+'?objectIds=1214&outFields=objectid,nprocesso,numalvara,alteracoes,plantasintesepdf,plantasintesedwf&outSR=4326&returnGeometry=true&f=geojson');
assert.equal(municipal.features.length,1);
const [parcel]=municipal.features;
assert.equal(parcel.properties.nprocesso,'L-30/01');
assert.equal(String(parcel.properties.numalvara),'247');
assert(turf.booleanValid(parcel)&&!turf.kinks(parcel).features.length);
const bbox=turf.bbox(parcel).join(',');
const crus=await get('https://ogcapi.dgterritorio.gov.pt/collections/crus/items?f=json&limit=500&bbox='+bbox);
assert(crus.features.length<500);
const zones=[],cuts=[];
for(const f of crus.features){
  const cut=turf.intersect(turf.featureCollection([parcel,f]));
  if(!cut)continue;
  const p=f.properties;
  cuts.push(cut);
  zones.push({id:p.fid,designation:p.designacao_no_plano,date:p.data_pub_origem,area:turf.area(cut)});
}
assert(cuts.length);
const total=turf.area(parcel),covered=turf.area(cuts.length===1?cuts[0]:turf.union(turf.featureCollection(cuts)));
const result={source,objectid:1214,bbox,total,covered,overlap:Math.max(0,zones.reduce((sum,z)=>sum+z.area,0)-covered),zones};
console.log(JSON.stringify(result));
await fs.mkdir('test-output',{recursive:true});
await fs.writeFile('test-output/palmela-area.json',JSON.stringify(result,null,2));
assert(Math.abs(covered-total)<.01 && result.overlap<.01);
assert.deepEqual(zones.map(z=>z.id).sort(),[235521,235855,236240]);
assert(zones.every(z=>z.date?.startsWith('2026-08-10')));
const type1=zones.find(z=>z.id===235855),type3=zones.find(z=>z.id===236240),residual=zones.find(z=>z.id===235521);
assert.match(type1.designation,/do tipo 1$/);
assert.match(type3.designation,/do tipo 3$/);
assert(Math.abs(100*type1.area/total-81.85)<.01 && Math.abs(100*type3.area/total-18.15)<.01);
assert.match(residual.designation,/Espaços Agrícolas/);
assert(residual.area>0&&residual.area<=.01);
const {state,page,close,problems}=await openAmlBrowser();
state.fixture=amlFixtures.find(f=>f.municipio==='palmela');
try{
  const hdr={'access-control-allow-origin':'*'};
  for(const [route,json] of [
    ['https://ogcapi.dgterritorio.gov.pt/collections/crus/items?**',crus],
    ['https://geoportal.cm-palmela.pt/arcgis/rest/services/GestaoUrbanistica/MapServer/0/query?**',municipal],
  ])await page.route(route,r=>r.fulfill({json,headers:hdr}));
  await page.locator('#lp-import-file').setInputFiles({
    name:'perimetro-247.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(parcel)),
  });
  await page.waitForFunction(()=>/Análise do terreno concluída|indisponível|inválida/i.test(document.querySelector('#aml-message').textContent));
  const content=await page.locator('#aml-area-results').textContent();
  assert.match(content,/Cálculo agregado não disponibilizado/);
  assert.match(content,/instrumentos específicos/);
  assert.match(content,/Plantas com aditamentos distintos/);
  const summary=await page.locator('#aml-area-results .lp-decision').innerText();
  assert.match(summary,/Interseção residual.*Espaços Agrícolas/);
  assert.equal(await page.locator('#aml-area-results .lp-area-class').count(),2);
  assert.match(content,/do tipo 1/);
  assert.match(content,/do tipo 3/);
  await page.locator('#aml-export').evaluate(b=>b.click());
  const area=Number(await page.locator('#lp-report-area').inputValue());
  assert(Math.abs(area-total)<.01);
  await page.locator('#lp-report-generate').click();
  await page.locator('#lp-report-preview').waitFor();
  const report=page.locator('#lp-preview-content');
  const text=await report.innerText();
  assert.match(text,/Interseção residual.*Espaços Agrícolas/);
  assert.match(text,/Viabilidade não determinada/);
  assert.match(text,/PT-TM06/);
  assert.match(text,/Plantas com aditamentos distintos/);
  assert.match(text,/não foi identificado um lote individual/);
  assert.doesNotMatch(await report.locator('.lp-r-capacity').innerText(),/Cenário base pelo índice global|Construção por índice/);
  await page.evaluate(()=>{window.print=()=>{};});
  await page.locator('#lp-preview-print').click();
  await page.emulateMedia({media:'print'});
  const print=page.locator('#aml-print');
  assert(await print.isVisible());
  assert.match(await print.innerText(),/Interseção residual.*Espaços Agrícolas/);
  await print.evaluate(el=>{
    const label=document.createElement('strong');
    label.textContent='Ensaio com fontes parcialmente simuladas · perímetro de loteamento sem identificação do lote';
    el.prepend(label);
  });
  const pdf=await page.pdf({path:'test-output/palmela-perimetro.pdf',preferCSSPageSize:true,printBackground:true});
  assert(pdf.toString('latin1',0,5)==='%PDF-');
  await page.emulateMedia({media:'screen'});
  const lots=await get('https://geoportal.cm-palmela.pt/arcgis/rest/services/GestaoUrbanistica/MapServer/3/query?objectIds=2954,7226,2986&outFields=objectid,n_processo,id_lote,n_lote,area_lote,a_brt_cons&returnGeometry=true&outSR=4326&f=geojson');
  assert.equal(lots.features.length,3);
  await page.route('https://geoportal.cm-palmela.pt/arcgis/rest/services/GestaoUrbanistica/MapServer/3/query?**',
    r=>r.fulfill({json:lots,headers:hdr}));
  for(const selection of [parcel,...lots.features]){
    const n=selection.properties.n_lote?.trim();
    if(n){
      assert.equal(selection.properties.n_processo,'L-030/01');
      assert(turf.booleanValid(selection)&&!turf.kinks(selection).features.length);
      const outside=turf.difference(turf.featureCollection([selection,parcel]));
      assert(!outside||turf.area(outside)<.01,'Lote fora da operação');
    }
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#lp-import-file').setInputFiles({
      name:'seleção.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(selection)),
    });
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    const card=await page.locator('#aml-area-results .lp-decision').innerText();
    await page.locator('#aml-export').evaluate(b=>b.click());
    await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor();
    const note=await page.locator('#lp-preview-content .lp-r-capacity').innerText();
    for (const view of [card,note]){
      if(n)assert(view.includes('Lote cartográfico '+n+' · alvará 247'),view.slice(0,400));
      else assert.doesNotMatch(view,/Lote cartográfico/);
      assert.equal(view.includes('27,45 m² de construção em cave'),n==='58');
      assert.equal(view.includes('fração O, loja 14'),n==='198');
      assert.doesNotMatch(view,/Cenário base pelo índice global|Simular parâmetros/);
    }
    console.log('Perímetro importado com três lotes de controlo. Seleção validada',n||'operação completa');
  }
  assert.deepEqual(problems,[]);
  console.log('Importação do perímetro, relatório e suspensão conferidos. A camada de loteamento usa a cópia da camada municipal 4. Restantes serviços simulados.');
} catch(e){
  console.error(await page.locator('#aml-message').textContent(),(await page.locator('#aml-area-results').textContent()).slice(0,480),problems.slice(0,2));
  throw e;
}finally{await close();}
