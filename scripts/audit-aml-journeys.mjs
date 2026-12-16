import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const site = 'https://pedroalmeida-del.github.io/consulta-de-solo/';
const dir = 'test-output/aml-journeys';
const samples = JSON.parse(await fs.readFile('data/aml-interpretation-review.json', 'utf8')).spatialSample.results;
// node scripts/audit-aml-journeys.mjs [--resume | --offline] [alcochete almada ...]
// Reuse --resume only within one deployment. --offline checks saved evidence, not source availability.
const args = process.argv.slice(2).filter(s=>!['--resume','--offline'].includes(s));
const offline = process.argv.includes('--offline');
assert(args.every(m=>samples.some(s=>s.municipio===m)), 'Município desconhecido');
await fs.mkdir(dir, {recursive:true});
const browser = offline ? null : await chromium.launch({channel:'chrome'});
const normalize = s => s.normalize('NFD').replace(/\p{M}/gu,'').replace(/\s+/g,' ').toLowerCase();
async function verify(sample,report) {
  const {municipio,pt:[lon,lat],designation} = sample;
  assert.equal(report.site,site);
  assert.equal(report.lat,lat);
  assert.equal(report.lon,lon);
  assert.deepEqual(report.errors,[]);
  for(const kind of ['point','simulated']) {
    const path = dir+'/'+municipio+'-'+kind;
    const result = report[kind];
    const body = await fs.readFile(path+'.txt','utf8');
    const preview = await fs.readFile(path+'-preview.txt','utf8');
    const bytes = await fs.readFile(path+'.pdf');
    const point = kind==='point';
    const location = point ? 'Ponto '+lat.toFixed(6)+', '+lon.toFixed(6) : 'Centro indicativo do terreno ';
    const missing = preview.split('\n').filter(line=>/^(Sem resposta|Resposta parcial)/i.test(line));
    if(missing.length) console.warn(municipio,kind,missing.map(line=>line.slice(0,120)));
    result.checks = {
      selection: normalize(preview).includes(normalize(municipio+' · '+location)),
      area: point ? /Área indicada \(não delimitada\)\s+1000 m²/.test(preview) : /Área medida no mapa/.test(preview),
      classification: [body,preview].every(text=>normalize(text).includes(normalize(designation))),
      interpretation: !!result.interpretation[1] && body.includes(result.interpretation[1]),
      action: !!result.action && body.includes(result.action),
      sources: result.sources.some(link=>new URL(link).hostname.endsWith('.dgterritorio.gov.pt')),
      pdf: result.pdf && bytes.subarray(0,5).toString()==='%PDF-'
    };
    assert(Object.values(result.checks).every(Boolean),kind+' '+JSON.stringify(result.checks));
  }
}
async function run(sample, mobile) {
  const {municipio,pt:[lon,lat]} = sample;
  const page = await browser.newPage({viewport:mobile ? {width:390,height:844} : {width:1400,height:920}, isMobile:mobile, hasTouch:mobile, locale:'pt-PT'});
  const prefix = dir+'/'+municipio;
  const report = {municipio, mobile, lat, lon, site, date:new Date(), errors:[], failures:[]};
  const get = selector => page.locator(selector);
  page.setDefaultTimeout(12000);
  page.on('pageerror', e=>report.errors.push(e.message));
  page.on('response', r=>{if(r.status()>=400) report.failures.push([r.status(),r.url().split('?')[0]])});
  page.on('requestfailed', r=>report.failures.push([r.failure()?.errorText,r.url().split('?')[0]]));
  async function capture(kind,button) {
    const path = prefix+'-'+kind;
    const body = await get('body').innerText();
    await fs.writeFile(path+'.txt',body);
    report[kind] = {links:await get('a[href^="http"]:visible').count(), alerts:body.split('\n').filter(l=>/parcial|falhou|indisponível|sem resposta|incomplet/i.test(l))};
    await get(button).click();
    await get('#lp-report-generate').click();
    const pdf = get('#lp-preview-content');
    await pdf.waitFor();
    const preview = await pdf.innerText();
    await fs.writeFile(path+'-preview.txt',preview);
    const result = report[kind];
    result.action = preview.match(/Próxima ação: (.+)/)?.[1];
    result.interpretation = preview.split('\n').filter(Boolean).slice(3,6);
    result.sources = await pdf.locator('a[href^="http"]').evaluateAll(anchors=>anchors.map(a=>a.href));
    result.gaps = preview.match(/Por confirmar\n([\s\S]*?)Uso \/ operação/)?.[1];
    // Let Chrome create the PDF without an interactive system print dialog.
    await page.evaluate(()=>{window.print=()=>{};});
    await get('#lp-preview-print').click();
    await page.emulateMedia({media:'print'});
    await get('#aml-print').waitFor();
    await page.pdf({path:path+'.pdf',printBackground:true,preferCSSPageSize:true});
    await page.emulateMedia({media:'screen'});
    report[kind].pdf = true;
    console.log(municipio,kind,report[kind].links);
  }
  try {
    await page.goto(site+'?lat='+lat+'&lon='+lon,{waitUntil:'domcontentloaded',timeout:45000});
    await get('#lp-pq-area').fill('1000');
    await page.waitForFunction(()=>/^(Consulta das fontes configuradas concluída|Consulta parcial)/.test(document.querySelector('#out .lp-context-check')?.textContent||''),null,{timeout:60000});
    await capture('point','#lp-pq-pdf');
    await get('#lp-pq-draw').click();
    const map = get('#map');
    const {width,height} = await map.boundingBox();
    for(const [x,y] of [[-25,-25],[25,-25],[25,25],[-25,25]]) {
      const position = {x:Math.round(width/2)+x,y:Math.round(height/2)+y};
      if(mobile) await map.tap({position});
      else await map.click({position});
    }
    await get('.lp-map-draw-actions').getByText('Concluir').click();
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent),null,{timeout:60000});
    await capture('simulated','#lp-open-pdf');
    await verify(sample,report);
    report.ok=true;
  } catch(e) {
    console.error(municipio,e.message.slice(0,250));
    report.error=e.message;
    process.exitCode=1;
    await page.screenshot({path:prefix+'-error.png'}).catch(()=>{});
    await fs.writeFile(prefix+'-error.txt',await get('body').innerText().catch(()=>''));
  } finally {
    await fs.writeFile(prefix+'.json',JSON.stringify(report,null,2));
    await page.close();
  }
}
try {
  const queue = samples.entries();
  async function worker() {
    for(const [i,s] of queue) {
      if(args.length && !args.includes(s.municipio)) continue;
      if(offline || process.argv.includes('--resume')) {
        try {
          const previous = JSON.parse(await fs.readFile(dir+'/'+s.municipio+'.json','utf8'));
          assert(previous.simulated?.pdf,previous.error);
          await verify(s,previous);
          assert(previous.ok,previous.error);
          console.log(s.municipio,'OK',previous.date);
          continue;
        } catch(e) {
          if(offline) {
            console.error(s.municipio,e.message.slice(0,250));
            process.exitCode=1;
            continue;
          }
        }
      }
      await run(s,i%2===1);
    }
  }
  await Promise.all([worker(),worker()]);
} finally { await browser?.close(); }
