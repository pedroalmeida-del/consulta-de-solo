import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {area, booleanPointInPolygon, booleanValid} from '@turf/turf';
import assert from 'node:assert/strict';

// Only read published sample points. Never persist cadastral IDs, coordinates, screenshots or the printable document.
const dir='test-output/aml-cadastre';
const site='https://pedroalmeida-del.github.io/consulta-de-solo/';
const source='https://ogcapi.dgterritorio.gov.pt/collections/cadastro/items';
const samples=JSON.parse(await fs.readFile('data/aml-interpretation-review.json','utf8')).spatialSample.results;
const args=process.argv.slice(2);
const names=args.length?args:['alcochete','seixal','mafra'];
assert(names.length<=4&&new Set(names).size===names.length&&names.every(n=>samples.some(s=>s.municipio===n)));
const num=x=>Number(x?.replace(/\s/g,'').replace(',','.'));
const normalize=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ');
await fs.mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
async function audit({municipio,pt,designation},mobile) {
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1400,height:920},isMobile:mobile,hasTouch:mobile,locale:'pt-PT'});
  const get=selector=>page.locator(selector);
  const r={municipio,date:new Date(),site,source,mobile,errors:0,ok:false};
  page.on('pageerror',()=>r.errors++);
  page.setDefaultTimeout(14000);
  let phase='open';
  try {
    const reply=page.waitForResponse(res=>res.url().split('?')[0]===source,{timeout:28000}).catch(()=>null);
    const html=await page.goto(site+'?lat='+pt[1]+'&lon='+pt[0],{waitUntil:'domcontentloaded',timeout:30000});
    r.etag=html.headers().etag;
    phase='cadastre reply';
    const response=await reply;
    r.status=response?.status();
    assert(response?.ok());
    const data=await response.json();
    r.returned=data.features.length;
    r.matched=data.numberMatched;
    r.next=!!data.links?.some(l=>l.rel==='next');
    assert(!r.next&&(!Number.isFinite(r.matched)||r.matched===r.returned));
    if(!r.returned&&r.matched===0){
      phase='point only';
      await page.waitForFunction(()=>!document.querySelector('#lp-cad-offer').hasAttribute('aria-busy'));
      await get('#lp-pq-pdf').waitFor();
      r.pointOnly=await get('#lp-cad-offer').isHidden()&&await get('#lp-point-quick').isVisible();
      assert(r.pointOnly&&!r.errors);
      r.ok=true;
      return;
    }
    phase='unique interior';
    const hits=data.features.filter(f=>booleanPointInPolygon(pt,f));
    assert.equal(hits.length,1);
    const feature=hits[0];
    assert(booleanValid(feature)&&booleanPointInPolygon(pt,feature,{ignoreBoundary:true}));
    r.areaGeometry=+area(feature).toFixed(2);
    r.areaDgt=feature.properties.areavalue;
    phase='offer';
    const offer=get('#lp-cad-offer');
    await offer.getByText('Analisar terreno').waitFor();
    r.areaOffer=num((await offer.innerText()).match(/Cadastro DGT · ([\s\d,]+) m²/)?.[1]);
    assert.equal(r.areaOffer,Math.round(r.areaDgt));
    phase='select';
    await offer.getByText('Analisar terreno').click();
    phase='analysis';
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent),null,{timeout:85000});
    phase='hero';
    const hero=await get('.lp-area-hero .lp-land-size').innerText();
    if(!(await get('body').innerText()).includes('Cadastro DGT · contorno escolhido por si')) {
      phase='coverage';
      const coverage=get('.lp-coverage');
      if(!await coverage.evaluate(el=>el.open)) await coverage.locator(':scope > summary').click();
      phase='area method';
      const method=coverage.locator('details').filter({hasText:'Como foi medida a área'}).last();
      if(!await method.evaluate(el=>el.open)) await method.locator(':scope > summary').click();
    }
    const classes=get('.lp-area-class');
    const details=classes.first().locator('xpath=ancestor::details[1]');
    if(await details.count()&&!await details.evaluate(el=>el.open))await details.locator(':scope > summary').click();
    const screen=await get('body').innerText();
    r.selected=await offer.isHidden()&&screen.includes('Cadastro DGT · contorno escolhido por si');
    r.areaScreen=num(hero.match(/([\d][\d\s,]*) m²/)?.[1]);
    phase='preview';
    await get('#lp-open-pdf').click();
    await get('#lp-report-generate').click();
    await get('#lp-preview-content').waitFor();
    const preview=await get('#lp-preview-content').innerText();
    r.areaMeasured=num(preview.match(/Área medida no mapa\s+([\s\d,]+) m²/)?.[1]);
    r.areaReferenced=num(preview.match(/Área indicada pela DGT · ([\s\d,]+) m²/)?.[1]);
    r.cadPdf=preview.includes('Cadastro DGT · contorno escolhido pelo utilizador');
    r.partial=/Sem resposta|Resposta parcial|Não foi possível consultar agora|Tempo excedido|Autenticação ·/.test(preview);
    r.mismatch=/diferença entre a área da DGT e a área medida/i.test(preview);
    r.classification=[screen,preview].every(text=>normalize(text).includes(normalize(designation)));
    const towns=preview.match(/^(.+) · Centro indicativo do terreno/m)?.[1]||'';
    r.municipality=towns.split(' / ').map(normalize).includes(normalize(municipio));
    const action=preview.match(/Próxima ação: (.+)/)?.[1];
    r.actionMatches=!!action&&normalize(screen).includes(normalize(action));
    r.hasSources=await get('#lp-preview-content a[href*="dgterritorio.gov.pt"]').count()>0;
    phase='print';
    await page.evaluate(()=>{window.print=()=>{};});
    await get('#lp-preview-print').click();
    await page.emulateMedia({media:'print'});
    await get('#aml-print').waitFor();
    const pdf=await page.pdf({printBackground:true,preferCSSPageSize:true});
    r.pdf=pdf.subarray(0,5).toString()==='%PDF-';
    phase='checks';
    assert(r.selected&&r.cadPdf&&r.classification&&r.municipality&&r.actionMatches&&r.hasSources&&r.pdf&&!r.errors);
    assert(Math.abs(r.areaMeasured-r.areaGeometry)<=0.01&&Math.abs(r.areaReferenced-r.areaDgt)<=0.01);
    assert(Math.abs(r.areaScreen-r.areaGeometry)<=0.51);
    r.ok=true;
  } catch(e) {
    r.failure=phase;
    r.errorName=e.name;
    process.exitCode=1;
  } finally {
    console.log(JSON.stringify(r));
    await fs.writeFile(dir+'/'+municipio+'.json',JSON.stringify(r,null,2));
    await page.close();
  }
}
try {
  for(const name of names) await audit(samples.find(s=>s.municipio===name),['seixal','amadora'].includes(name));
} finally {await browser.close();}
