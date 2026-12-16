// Optional live regression. Only the operation boundary and CRUS are real.
// The browser replays these two responses. Other services and imagery are simulated.
import assert from 'node:assert/strict';
import {bbox,booleanValid,kinks} from '@turf/turf';
import {openAmlBrowser} from './test-aml-browser.mjs';

async function source(url) {
  const res=await fetch(url,{signal:AbortSignal.timeout(25000),redirect:'error'});
  assert(res.ok,'HTTP '+res.status);
  const data=await res.json();
  assert(Array.isArray(data.features)&&!data.error&&!data.exceededTransferLimit);
  assert(!data.links?.some(l=>l.rel==='next'));
  return data;
}

const service='https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_MUNI_INTER/MapServer/957/query';
const op=await source(service+'?objectIds=4228&outFields=OBJECTID,id_lot,alvara,ano_alvara&returnGeometry=true&outSR=4326&f=geojson');
assert.equal(op.features.length,1);
const feature=op.features[0];
assert.equal(feature.properties.OBJECTID,4228);
assert.equal(feature.properties.alvara,'8/88');
assert(booleanValid(feature)&&!kinks(feature).features.length);
const crus='https://ogcapi.dgterritorio.gov.pt/collections/crus/items';
const data=await source(crus+'?f=json&limit=100&bbox='+bbox(feature).join(','));
assert.equal(data.numberMatched,data.features.length);
assert.equal(data.features.length,6,'Mudou a amostra da DGT. Rever o perímetro e as classificações.');
const {page,state,problems,close}=await openAmlBrowser();
state.lotLayers={957:op.features};
try {
  await page.setViewportSize({width:390,height:844});
  await page.route(crus+'*',route=>route.fulfill({json:data,headers:{'access-control-allow-origin':'*'}}));
  await page.locator('#lp-import-file').setInputFiles({
    name:'operacao-4228.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature)),
  });
  const summary=page.locator('#aml-area-results .lp-area-split');
  await summary.waitFor();
  const rows=await summary.locator('.lp-zone-row').allTextContents();
  const channel='.lp-gap a[href*="servicosonline.cm-seixal.pt/"]';
  assert.equal(await page.locator('#aml-area-results '+channel).count(),1);
  assert.match(await page.locator('#aml-area-results .lp-gaps').innerText(),/30A82 · alvará 8\/88/);
  assert.equal(rows.length,3);
  assert.match(rows[0],/Residencial.*50,92%/);
  assert.match(rows[1],/Verde.*29,46%/);
  assert.match(rows[2],/Equipamentos e Infraestruturas.*19,62%/);
  await page.click('#lp-open-pdf');
  await page.click('#lp-report-generate');
  await page.locator('#lp-report-preview').waitFor();
  const text=(await page.locator('#lp-preview-content').innerText()).replace(/\s+/gu,' ');
  assert.match(text,/Capacidade máxima não determinada/);
  assert.equal(await page.locator('#lp-preview-content '+channel).count(),1);
  assert.match(text,/30A82 · alvará 8\/88.*Sem ligação no mapa/);
  assert.doesNotMatch(text,/Documentação a obter junto do município: alvará/);
  for(const amount of ['55 448,47','28 234,83','16 336,83','10 876,81'])assert(text.includes(amount+' m²'),amount);
  assert.deepEqual(problems,[]);
  console.log('Operação 4228, Seixal. Perímetro e CRUS oficiais, outros serviços simulados. Ficha e pré-visualização conferidas.');
}finally{await close()}
