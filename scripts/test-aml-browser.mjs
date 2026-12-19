import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

// Run with node scripts/test-aml-browser.mjs. LP_LEAFLET_CACHE may point
// to an offline cache containing the Leaflet files pinned in index.html.
const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://aml-browser.test';
const temp = os.tmpdir();
const output = path.join(root, 'test-output');
const read = (file) => fs.readFile(path.join(root, file));
const readJson = async (file) => JSON.parse(await read(file));
const html = (await read('index.html')).toString('utf8');
const {spatialSample} = await readJson('data/aml-interpretation-review.json');
const coverage = await readJson('data/aml-crus-designation-coverage.json');
const normalize = (value) => value.normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();

assert.equal(spatialSample.verifiedMunicipalities, 18);
assert.equal(spatialSample.results.length, 18);
assert.equal(new Set(spatialSample.results.map((sample) => sample.municipio)).size, 18);
assert.deepEqual(
  spatialSample.results.map((sample) => sample.municipio).sort(),
  coverage.municipalities.map((entry) => entry.municipio).sort(),
);

const theoryShown = new Set();
const fixtures = spatialSample.results.flatMap((sample) => {
  assert.equal(sample.status, 'classe_verificada', sample.municipio);
  assert(sample.pt.length === 2 && sample.pt.every(Number.isFinite), sample.municipio);
  const {rows, dtcc} = coverage.municipalities.find((entry) => entry.municipio === sample.municipio);
  const matches = rows.filter((row) => row.designacao === sample.designation
    && row.dataPubOrigem?.slice(0, 10) === sample.sourceDate.slice(0, 10));
  assert(matches.length, `${sample.municipio}: designação/data ausentes da cobertura CRUS`);
  // Keep the 18 observed point attributes separate from two alternative catalogue combinations.
  const observed=matches.filter(r=>r.classe===sample.classe&&r.categoria===sample.categoria);
  assert.equal(observed.length,1,sample.municipio+' · classe e categoria do ponto');
  return matches.map((row) => ({...sample, row, dtcc, observed:row===observed[0], variants: matches.length}));
});

const digest = (body) => createHash('sha512').update(body).digest('base64');
// Painel do ponto: a área manual deixou de estar no ecrã principal (é pedida na ficha PDF) e o uso só aparece quando muda a resposta.
// Estes atalhos escrevem no estado do painel quando o campo está oculto e abrem «Definir o terreno» antes de clicar nas ações secundárias.
const quickFallbacks={area:0,use:0,define:0};
function pq(page,selector){
  const target=page.locator(selector);
  return new Proxy(target,{get(t,prop){
    if(selector==='#lp-pq-area'&&prop==='fill')return async value=>{quickFallbacks.area++;await t.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},String(value));};
    if(selector==='#lp-pq-use'&&prop==='selectOption')return async option=>{
      if(await t.isVisible())return t.selectOption(option);
      quickFallbacks.use++;
      await t.evaluate((el,label)=>{const o=[...el.options].find(x=>x.label===label||x.value===label);el.value=o.value;el.dispatchEvent(new Event('change',{bubbles:true}));},option.label);
    };
    if((selector==='#lp-pq-cad'||selector==='#lp-pq-draw')&&prop==='click')return async(...a)=>{
      if(!await t.isVisible()){quickFallbacks.define++;await page.locator('#lp-pq-define>summary').click();}
      return t.click(...a);
    };
    const v=Reflect.get(t,prop);return typeof v==='function'?v.bind(t):v;
  }});
}

async function loadVendor() {
  const existingCaches = (await fs.readdir(temp, {withFileTypes: true}))
    .filter((entry) => entry.isDirectory() && entry.name.startsWith('laplace-point-'))
    .map((entry) => path.join(temp, entry.name));
  const cache = path.join(temp, 'laplace-aml-leaflet');
  const cachePaths = [process.env.LP_LEAFLET_CACHE, cache, ...existingCaches].filter(Boolean);
  const vendor = new Map();
  for (const filename of ['leaflet.min.js', 'leaflet.min.css']) {
    const tag = [...html.matchAll(/<(?:script|link)\b[^>]*>/gi)].map(([value]) => value)
      .find((value) => value.includes('/' + filename + '"'));
    const url = tag?.match(/(?:src|href)="(https:[^"]+)"/)?.[1];
    const integrity = tag?.match(/integrity="sha512-([^"]+)"/)?.[1];
    assert(url && integrity, `${filename}: URL ou integridade SHA-512 em falta`);
    let body;
    for (const dir of cachePaths) {
      const candidate = await fs.readFile(path.join(dir, filename)).catch(() => null);
      if (candidate && digest(candidate) === integrity) {
        body = candidate;
        break;
      }
    }
    if (!body) {
      body = execFileSync('curl', ['--fail', '--silent', '--show-error', '--location',
        '--max-time', '35', url], {maxBuffer: 2 * 1024 * 1024});
      assert.equal(digest(body), integrity, filename);
      await fs.mkdir(cache, {recursive: true});
      await fs.writeFile(path.join(cache, filename), body);
    }
    vendor.set(url, {body, contentType: filename.endsWith('.js') ? 'text/javascript' : 'text/css'});
  }
  return vendor;
}

const collection = (features = []) => ({
  type: 'FeatureCollection', features, numberMatched: features.length, links: [],
});
const unavailablePath = '/collections/srup_ren_areal/items';
const cors = {'access-control-allow-origin': '*'};
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aVx0AAAAASUVORK5CYII=', 'base64');
const localTypes = {
  '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.geojson': 'application/geo+json', '.html': 'text/html; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml',
};

function feature(fixture) {
  const [x, y] = fixture.pt;
  const pad = 0.00005;
  const corners = [
    [x - pad, y - pad], [x + pad, y - pad], [x + pad, y + pad],
    [x - pad, y + pad], [x - pad, y - pad],
  ];
  return {
    type: 'Feature',
    id: fixture.fid,
    geometry: {type: 'Polygon', coordinates: [corners]},
    properties: {
      municipio: fixture.municipio === 'setubal' ? 'Setúbal' : fixture.municipio,
      dtcc: fixture.dtcc,
      classe_2021: fixture.row.classe,
      categoria_2021: fixture.row.categoria,
      designacao_no_plano: fixture.designation,
      data_pub_origem: fixture.sourceDate,
      situacao_pdm: fixture.row.situacaoPdm,
    },
  };
}

async function installRoutes(context, state, vendor) {
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const payload = (json, status = 200) => route.fulfill({json, status, headers: cors});
    if (vendor.has(url.href)) return route.fulfill({...vendor.get(url.href), headers: cors});
    if (url.href === 'https://cdn.jsdelivr.net/npm/@turf/turf@7.2.0/turf.min.js') {
      return route.fulfill({path:'node_modules/@turf/turf/turf.min.js', contentType:'text/javascript', headers:cors});
    }
    if (url.origin === origin) {
      if (url.pathname === '/') return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
      // Os percursos simulam os serviços oficiais. A cartografia própria tem provas próprias em validate-map.
      // As camadas de Odivelas só existem na cópia própria: aqui respondem sem elementos.
      if (/^\/data\/cartografia\/odivelas\/[^/]+\/index\.json$/.test(url.pathname)) return route.fulfill({json: {tile_graus: 0.04, niveis: 4, calc: []}});
      if (url.pathname.startsWith('/data/cartografia/')) return route.fulfill({status: 404});
      // Os pontos de teste são fictícios: os limites reais dos PP e PU (SNIT) são trocados por polígonos fictícios longe dos pontos. A lógica dos planos é provada em validate-map.
      if (/^\/data\/aml-p[pu]-limites\.geojson$/.test(url.pathname)) return route.fulfill({json: {type: 'FeatureCollection', features: Array.from({length: 100}, (_, i) => ({type: 'Feature', properties: {idigt: -1 - i, nome: 'Plano fictício fora de Portugal'}, geometry: {type: 'Polygon', coordinates: [[[i, 0], [i + .001, 0], [i + .001, .001], [i, .001], [i, 0]]]}}))}});
      const contentType = localTypes[path.extname(url.pathname)];
      if ((url.pathname === '/legal.html' || /^\/data\/[\w./-]+$/.test(url.pathname)) && contentType) {
        const body = await read(url.pathname.slice(1)).catch(() => null);
        if (body) return route.fulfill({body, contentType});
        state.missingLocal.add(url.pathname);
      }
      return route.fulfill({status: 404});
    }
    if (url.hostname === 'ogcapi.dgterritorio.gov.pt' && url.pathname === '/collections/crus/items') {
      const bounds = url.searchParams.get('bbox')?.split(',').map(Number);
      const [x, y] = state.fixture?.pt || [];
      const includesPoint = bounds?.length === 4 && x >= bounds[0] && y >= bounds[1]
        && x <= bounds[2] && y <= bounds[3];
      if (includesPoint) state.crusRequests++;
      return payload(collection(state.testZones??(includesPoint ? [feature(state.fixture)] : [])));
    }
    if (url.hostname === 'ogcapi.dgterritorio.gov.pt' && /^\/collections\/[\w-]+\/items$/.test(url.pathname)) {
      if (url.pathname === unavailablePath && state.failRen) {
        state.renFailures++;
        if(state.failRen==='once'&&state.renFailures===2)return payload(collection([]));
        return payload({title: 'REN temporariamente indisponível (simulado)'}, 503);
      }
      if (url.pathname === unavailablePath && state.localTest) {
        const [x,y]=state.fixture.pt;
        const bounds=url.searchParams.get('bbox').split(',').map(Number);
        if(bounds[2]-bounds[0]>.0001)state.localTest.calls++;
        return payload(collection([feature(state.fixture),feature({...state.fixture,pt:[x+.0012,y]}),
          feature({...state.fixture,pt:[x+.0015,y+.0012]})]));
      }
      if (url.pathname === unavailablePath && state.renFeature) return payload(collection([state.renFeature]));
      if (url.pathname === '/collections/srup_ren_linear/items' && state.renLine) {
        return payload(collection([state.renLine]));
      }
      return payload(collection());
    }
    if (url.searchParams.get('f') === 'pjson' && /\/MapServer$/i.test(url.pathname)) {
      return payload({layers: ['Planos de Pormenor', 'PMOTs', 'Alvarás', 'UOPG']
        .map((name, id) => ({name, id}))});
    }
    const lisbonLayer=url.pathname.match(/\/Planeamento\/FeatureServer\/([01])\/query\/?$/i)?.[1];
    if(lisbonLayer&&state.lisbonPlans)return payload(collection(state.lisbonPlans[lisbonLayer]||[]));
    const lotKey=url.pathname.match(/\/(GestaoUrbanistica|SERV_GEST_MUNI_INTER)\/MapServer\/(0|3|957)\/query\/?$/i)?.[2];
    if(lotKey&&state.lotLayers?.[lotKey])return payload(collection(state.lotLayers[lotKey]));
    if (/\/query\/?$/i.test(url.pathname) || url.searchParams.get('request') === 'GetFeature') {
      return payload({...collection(), crs: {properties: {name: 'EPSG:3763'}}});
    }
    if (url.href === 'https://cdn.jsdelivr.net/npm/proj4@2.15.0/dist/proj4.js') {
      // The WFS replies carry no geometry. Only the outgoing simulated bbox
      // requires a transform, and its values are not used by the fixture.
      return route.fulfill({body: 'window.proj4 = (_from, _to, point) => point;',
        contentType: 'text/javascript'});
    }
    if (/\.(?:json|geojson)$/i.test(url.pathname) && request.resourceType() === 'fetch') {
      // External local-format layers require nonempty polygons. Keep these
      // simulated features outside all sample points.
      const outside = feature({...state.fixture, pt: [-7, 40]});
      return payload(collection([outside]));
    }
    if (request.resourceType() === 'image' || url.searchParams.get('REQUEST') === 'GetMap') {
      return route.fulfill({body: png, contentType: 'image/png', headers: cors});
    }
    // Blocks external fonts, VectorGrid and any resources not used by this test.
    // No browser request leaves Playwright, including mocked service requests.
    return route.abort();
  });
}

function articleNumbers(citation) {
  const result = new Set();
  for (const match of citation.matchAll(/\b(\d+)\.\s*º(?:\s*(?:[-–—]|\ba\b)\s*(\d+)\.\s*º)?/gu)) {
    const first = Number(match[1]);
    const last = Number(match[2] || first);
    if (last >= first && last - first < 20) {
      for (let n = first; n <= last; n++) result.add(n);
    }
  }
  return [...result];
}

async function observeArticle(scope, fixture) {
  const links = await scope.locator('a.lp-article-link').evaluateAll((anchors) => anchors.map((a) => ({
    text: a.textContent.trim(), href: a.href, fallback: a.classList.contains('lp-article-fallback'),
    line: (a.closest('td, p') || a).textContent.trim(),
  })));
  const content = normalize(await scope.innerText());
  const source = new URL(fixture.source);
  const documentId = source.pathname.split('/').at(-1);
  const samePublication = links.filter((link) => {
    const cited = new URL(link.href);
    return (cited.origin === source.origin && cited.pathname === source.pathname)
      || (cited.origin === origin && cited.pathname === '/legal.html' && cited.searchParams.get('doc') === documentId);
  });
  const numbers = new Set(samePublication.flatMap((link) => articleNumbers(link.text)));
  // An article range in one citation is evidence for its intermediate numbers
  // when both ends link to the expected publication.
  for (const line of new Set(samePublication.map((link) => link.line))) {
    const endpoints = new Set(samePublication.filter((link) => link.line === line)
      .flatMap((link) => articleNumbers(link.text)));
    for (const [rangeText] of line.matchAll(/\b\d+\.\s*º\s*(?:[-–—]|\ba\b)\s*\d+\.\s*º/gu)) {
      const range = articleNumbers(rangeText);
      if (endpoints.has(range[0]) && endpoints.has(range.at(-1))) {
        for (const number of range) numbers.add(number);
      }
    }
  }
  const expected = articleNumbers(fixture.article);
  assert(expected.length, fixture.article);
  const missing = expected.filter((number) => !numbers.has(number));
  const warnings = /correspondencia regulamentar insuficiente ou ambigua|artigo especifico (ainda )?nao identificado|artigo (regulamentar )?.{0,30}por confirmar|cartografia anterior|data cartografica anterior|versoes ou classificacoes sobrepostas|regra especifica nao extraida|confirmar na planta municipal a alteracao por adaptacao/;
  const warning = content.match(warnings)?.[0];
  return {result: !missing.length ? 'coincide' : warning ? 'divergência sinalizada' : 'divergência sem aviso',
    missing, warning, links};
}

const area = '1000';
async function selectPoint(page, state, fixture, failRen = false) {
  Object.assign(state, {fixture, failRen, crusRequests: 0, renFailures: 0});
  const [lon, lat] = fixture.pt;
  await page.locator('#aml-search').evaluate((form, coords) => {
    form.querySelector('#aml-coord').value = coords;
    form.requestSubmit();
  }, `${lat}, ${lon}`);
  await page.waitForFunction(
    (coords) => document.querySelector('#lp-pq-coords')?.textContent === coords
      && /^(Consulta das fontes configuradas concluída|Consulta parcial)/.test(
        document.querySelector('#out .lp-context-check')?.textContent || '',
      ),
    `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
  );
  assert(state.crusRequests > 0, 'O ponto deve passar pela consulta CRUS da aplicação');
  // Num lote de alvará com quadro conhecido a ficha não pede área nem uso.
  if(!await page.locator('#lp-point-quick').evaluate(e=>e.classList.contains('lp-lot-mode')))await pq(page,'#lp-pq-area').fill(area);
  await page.waitForFunction(() => {
    const capacity = document.querySelector('#lp-pq-capacity');
    return capacity?.textContent && !capacity.textContent.startsWith('A interpretar');
  });
}

async function preview(page) {
  await page.locator('#lp-pq-pdf').click();
  assert.equal(await page.locator('#lp-report-area').inputValue(), area);
  await page.locator('#lp-report-generate').click();
  const dialog = page.locator('#lp-report-preview');
  const error = page.locator('#lp-report-error:not([hidden])');
  await dialog.or(error).waitFor({state: 'visible'});
  if (!await dialog.isVisible()) throw Error(await error.innerText());
}

async function verifyIdentity(page, fixture, renFailed=false) {
  const zone = page.locator('#lp-pq-zone');
  assert(await page.locator('#lp-point-quick').isVisible(), 'Ficha rápida deve estar visível');
  const quickText = normalize(await zone.innerText());
  assert(quickText.includes(fixture.municipio), `Concelho na ficha rápida: ${quickText}`);
  assert(quickText.includes(normalize(fixture.designation)), `Designação na ficha rápida: ${quickText}`);
  // Pergunta opcional da envolvente: só nas regras marcadas; a estimativa nunca entra nas linhas de parâmetros.
  const neighbour=page.locator('.lp-neighbour:visible').first(),asked=await neighbour.count()>0;
  if(asked){
    assert.equal(await neighbour.locator('.lp-neighbour-out').innerText(),'','Sem estimativa antes de responder');
    await neighbour.locator('input').fill('3');
    const estimate=await neighbour.locator('.lp-neighbour-out').innerText();
    assert.match(estimate,/Estimativa, a confirmar com a câmara/u);assert.match(estimate,/Pisos de referência\s+[1-3] pisos?/u);
    assert.equal(await neighbour.locator('.lp-metric').count(),0,'Estimativa fora das linhas de parâmetros');
  }
  if(['almada','amadora'].includes(fixture.municipio)&&/consolidad|^espaço urbano$/iu.test(fixture.designation))assert(asked,'Pergunta da envolvente em '+fixture.municipio);
  if(['oeiras','lisboa','seixal'].includes(fixture.municipio))assert(!asked,'Sem pergunta da envolvente em '+fixture.municipio);
  // Cenário pela regra: só com área indicada e só em regras com valores conferidos; nunca como capacidade autorizada.
  const theory=page.locator('#lp-point-quick .lp-theory'),hasTheory=await theory.count()>0;
  if(hasTheory){const t=await theory.first().innerText();assert.match(t,/Cenário pela regra/u);assert.match(t,/Área indicada\s+1\s?000 m²/u);assert.match(t,/O que limita: /u);assert.match(t,/Art\. \d+\.º/u);assert.equal(await theory.first().locator('.lp-metric').count(),0);theoryShown.add(fixture.municipio);}
  if(['lisboa','oeiras','almada','amadora','barreiro'].includes(fixture.municipio))assert(!hasTheory,'Sem cenário pela regra em '+fixture.municipio);
  await preview(page);
  const report = page.locator('#lp-preview-content');
  if(hasTheory)assert.match(await report.innerText(),/Cenário pela regra[\s\S]*O que limita: /u);else assert.doesNotMatch(await report.innerText(),/Cenário pela regra/u);
  if(asked)assert.match(await report.innerText(),/Estimativa pela envolvente, a confirmar com a câmara · prédios vizinhos declarados com 3 pisos/u);
  else assert.doesNotMatch(await report.innerText(),/Estimativa pela envolvente/u);
  const identity = report.locator(':scope > p').first();
  assert(normalize(await identity.innerText()).startsWith(fixture.municipio + ' · ponto '),
    `Localização do relatório: ${await identity.innerText()}`);
  const item = report.locator('.lp-r-item').filter({hasText: fixture.designation}).first();
  assert(await item.isVisible(), 'Designação CRUS no relatório');
  // Subzona municipal: Seixal, Mafra e Alcochete têm cópia vetorial. Na amostra de Alcochete a planta e a CRUS divergem e nada é mostrado.
  const subzone=({seixal:/ER 3 - altura máxima 8 m/u,mafra:/Núcleo urbano de nível II/u})[fixture.municipio];
  if(await page.locator('#out #lp-parameters .lp-rule-conditions').count()){assert.equal(await page.locator('#out #lp-parameters .lp-additional-rule > p.lp-note').count(),0,'Condições recolhidas na ficha');assert.equal(await page.locator('#out #lp-parameters .lp-rule-conditions').first().getAttribute('open'),null,'Condições fechadas por omissão');}
  if(['almada','oeiras','odivelas'].includes(fixture.municipio))assert(await page.locator('#out #lp-parameters .lp-rule-conditions').count()>0,'Valores primeiro, condições recolhidas');
  if(!['seixal','mafra','alcochete'].includes(fixture.municipio))assert.equal(await page.locator('#lp-subzone-toggle:visible').count(),0,'Sem botão de subzonas fora dos concelhos com planta integrada');
  for(const scope of [page.locator('#out'),report]){
    const found=scope.locator('.lp-subzone[data-subzone="found"]');
    if(subzone){await found.first().waitFor({state:'attached'});assert.match(await found.first().textContent(),subzone);}
    else assert.equal(await scope.locator('.lp-subzone').count(),0,'Sem subzona fora dos municípios integrados');
    if(fixture.municipio==='seixal'&&fixture.row.classe!=='Solo Urbano'&&subzone){assert.equal(await found.first().getAttribute('data-rule'),null);assert.match(await found.first().textContent(),/por confirmar: a planta municipal e a CRUS não coincidem/u);}
    if(fixture.municipio==='mafra'&&/Áreas consolidadas$/u.test(fixture.designation)){await page.waitForTimeout(50);const shown=scope===report?[...(await report.innerText()).matchAll(/Núcleo I{1,3}(?![IV])/gu)].map(x=>x[0]):await scope.locator('.lp-metric:not([hidden]) > span').allTextContents();assert(shown.includes('Núcleo II')&&!shown.includes('Núcleo I')&&!shown.includes('Núcleo III'),'Mafra: só o nível do núcleo · '+(scope===report?'relatório':'ficha')+' · '+shown.join(', '));}
    if(fixture.municipio==='seixal'&&subzone){await page.waitForTimeout(50);assert.doesNotMatch(await scope.innerText().catch(()=>scope.textContent()),/não distingue ER/u,'Nota desatualizada pela subzona');}
    if(fixture.municipio==='seixal'&&scope!==report&&subzone)assert.equal(await page.locator('#lp-parameters > h3 + .lp-subzone').count(),1,'Subzona no topo dos parâmetros');
    if(fixture.municipio==='seixal'&&fixture.row.classe==='Solo Urbano'){const t=await found.first().textContent();assert.equal(await found.first().getAttribute('data-rule'),'ER 3');assert.match(t,/Uso dominante\s*Residencial/u);assert.match(t,/O PDM não fixa\. Em quarteirão ou banda, alinhamento e altura pelos edifícios da rua, salvo PU, PP ou alvará; o remate de quarteirão pode exceder o limite da subzona \(art\. 41\.º, n\.º 3\)/u);assert.equal((t.match(/altura máxima/giu)||[]).length,1,'Altura sem repetição');}
  }
  if(fixture.municipio==='seixal'){
    // Camada opcional: limites desenhados, legenda com a zona do ponto, e remoção ao desligar.
    const toggle=on=>page.locator('#lp-subzone-layer').evaluate((box,on)=>{box.checked=on;box.dispatchEvent(new Event('change',{bubbles:true}));},on);
    await toggle(true);
    await page.waitForFunction(()=>/zona do ponto/.test(document.querySelector('#lp-subzone-legend')?.textContent||''));
    const legend=await page.locator('#lp-subzone-legend').textContent();
    assert.match(legend,/Seixal/u);assert.match(legend,/ER 3 · zona do ponto/u);assert.match(legend,/Confirme na planta oficial/u);
    assert(await page.locator('#legend').isVisible()||await page.locator('#lp-report-preview').isVisible());
    assert.equal(await page.locator('#out .lp-subzone-show').first().textContent(),'Ocultar subzonas no mapa');
    assert.equal(await page.locator('#lp-subzone-toggle').getAttribute('aria-pressed'),'true','Subzonas junto da classificação do solo');
    assert.doesNotMatch(await page.locator('#out .lp-subzone').first().textContent(),/\d{2}\/\d{2}\/\d{4}/u,'Sem datas na subzona');
    const drawn=await page.locator('.leaflet-amlOverlay-pane path').count();assert(drawn>10,'Subzonas desenhadas: '+drawn);
    await toggle(false);
    assert(await page.locator('#lp-subzone-legend').isHidden());
    assert(await page.locator('.leaflet-amlOverlay-pane path').count()<drawn);
  }
  assert.match(await report.innerText(), /Área indicada \(não delimitada\)/u);
  const gap = ['alcochete','amadora','barreiro','montijo','sesimbra'].includes(fixture.municipio);
  const warning = 'REN · sem carta vetorial oficial';
  // O ponto 18153 fica fora da janela da peça 828. Em 18224 testamos as duas folhas.
  const sheets=({amadora:1,sesimbra:1})[fixture.municipio]??0;
  const ranGap=['lisboa','amadora'].includes(fixture.municipio);
  for(const scope of [page.locator('#lp-pq-findings'),report]){
    assert.equal((await scope.innerText()).includes('RAN · sem carta vetorial oficial'),ranGap);
    assert.equal(await scope.locator('a[href*="dgadr.gov.pt/cartografia/reserva-agricola-nacional"]').count(),ranGap?1:0);
    assert.equal(await scope.locator('a[href$="/localizacao-predio-face-a-ran/"]').count(),ranGap?1:0);
    assert.equal(await scope.locator('a[href*="pdm_planta_condicionantes_ran_ren.pdf"]').count(),fixture.municipio==='amadora'?1:0);
    assert.equal(await scope.locator('a[href*="157b00/37173717.pdf"]').count(),fixture.municipio==='amadora'?1:0);
    assert.equal(await scope.locator('a[href*="servico_05_PMOTS_PDM_condicionantes.html"]').count(),fixture.municipio==='amadora'?1:0);
    assert.equal(await scope.locator('a[href$="mainPDM.html#013"]').count(),Number(fixture.municipio==='amadora'));
    assert.equal(await scope.locator('a[href$="/0029500376.pdf#page=25"]').count(),Number(fixture.municipio==='lisboa'));
    assert.equal(await scope.locator('a[href*="pp_tren_alto_mira"]').count(),0);
    assert.equal(await scope.locator('a[href*="viewer=LxInterativa.LXi"]').count(),fixture.municipio==='lisboa'?1:0);
    assert.equal(await scope.locator('.lp-gap a[href*="oeirasinterativa.oeiras.pt/#/ig/home"]').count(),fixture.municipio==='oeiras'?1:0);
    assert.equal(await scope.locator('.lp-gap a[href*="portalautarquico.dgal.gov.pt/pt-PT/entidades_locais/concelhos/oeiras/"]').count(),fixture.municipio==='oeiras'?1:0);
    assert.equal(await scope.locator('a[href$="edital_35_pdm.pdf"]').count(),Number(fixture.municipio==='sesimbra'));
    assert.equal(await scope.locator('a[href*="edital_36_ribeira"]').count(),0);
    for(const sheet of ['PDM1106_1312020_Or_7.jpg','pdm1106_1312020_or_7_leg.jpg'])
      assert.equal(await scope.locator('a[href$="'+sheet+'"]').count(),Number(fixture.municipio==='lisboa'),sheet);
    for(const sheet of ['PDM1512_1292026_Or_C2.1.jpg','pdm1512_1292026_or_c2.1_leg.jpg'])
      assert.equal(await scope.locator('a[href$="'+sheet+'"]').count(),Number(fixture.municipio==='setubal'),sheet);
    for(const sheet of ['PDM1506_992025_Or_1.jpg','pdm1506_992025_or_1_leg.jpg'])
      assert.equal(await scope.locator('a[href$="'+sheet+'"]').count(),Number(fixture.municipio==='moita'),sheet);
    assert.equal(await scope.locator('a[href*="snit-sgt.dgterritorio.gov.pt/SNIT/Imagens/"]').count(),sheets*2+(['lisboa','setubal','moita'].includes(fixture.municipio)?2:0));
    assert.equal(await scope.locator('a[href="https://snit-sgt.dgterritorio.gov.pt/ren"]').count(),gap||renFailed||fixture.municipio==='sintra'?1:0);
    assert.equal(await scope.locator('a[href$="1111_REN_shp_1e0f7b8h.zip"]').count(),Number(fixture.municipio==='sintra'));
    const extraRen=({alcochete:['pdma_03_pc_ren.pdf',/proposta de revisão de 2026/],barreiro:['geoportal.cm-barreiro.pt/webpdm',/versão por confirmar/],montijo:['PDM/MapServer/67',/1997 · versão por confirmar/]})[fixture.municipio];
    if(extraRen)assert.match(await scope.locator('a[href*="'+extraRen[0]+'"]').textContent(),extraRen[1]);
  }
  const findings = await page.locator('#lp-pq-findings').innerText();
  const details = await report.innerText();
  if(ranGap){
    assert.match(details,/Potencial condicionado — não confirmado|Teto pela regra|Depende|Estimado pela envolvente|Referência do PDM|Não admite|Alvará de loteamento|Zona inundável|Solo rústico|Reunião necessária/);
    assert.doesNotMatch(details,/Viabilidade não determinada/);
    assert.doesNotMatch(details,/Sem incidências identificadas nas fontes consultadas|Cenário base pelo índice global/);
  }
  const parking=normalize(await report.locator('.lp-r-parking').innerText());
  if(fixture.municipio==='lisboa'){
    assert.match(parking,/abaixo de t3 e s.p. ≤ 150 m² 0,70 0,90 1 1/);
    assert.match(parking,/150 m² 1 1,25 1,35 1,50/);
    assert.match(parking,/0–0,10 0,25–0,40 0,40–0,60 0,40–0,60/);
    for (const p of [101,103])assert.equal(await report.locator('.lp-r-parking a[href$="3027530377.pdf#page='+p+'"]').count(),1);
    assert.equal(await report.locator('.lp-r-parking a[href*="www.lisboa.pt/fileadmin/"]').count(),0);
  }else if(fixture.municipio==='palmela')assert.match(parking,/total por fogo 2 lugares.*0,5 lugares publicos por fogo/);
  else if(fixture.municipio==='barreiro')assert.match(parking,/consolidada.*reconversao.*expansao/);
  else if(fixture.municipio==='moita')assert.match(parking,/1 lugar por fogo.*nucleos antigos/);
  else if(fixture.municipio==='seixal')assert.match(parking,/ate 120 m² por fogo 1,5 lugares.*2,5 lugares.*30% do total/);
  else if(fixture.municipio==='oeiras')assert.match(parking,/1,2 lugares por 80 m².*suplemento publico.*40% dos lugares/);
  else if(fixture.municipio==='cascais')assert.match(parking,/t2 2 t3 e t4 3 t5 ou superior confirmar.*sobrepoem-se.*loteamento/);
  else if(fixture.municipio==='sesimbra'){
    assert.doesNotMatch(parking,/1,5 lugares/);
    assert.doesNotMatch(parking,/pinhal do general|hb2|vila de sesimbra|quinta do conde/);
    assert.match(parking,/nao distingue a subzona/);
    assert.match(await report.locator('.lp-gap').filter({hasText:'planta 0.1'}).innerText(),/extratos 1 a 4/);
  }
  const checks={
    alcochete:/1,25 lugares por 100 m².*1 novo lugar por unidade/,
    almada:/t4 ou superior.*abaixo de 200 m²/,
    amadora:/ate t3 e area bruta ate 150 m² 2 lugares por fogo.*t4 ou superior.*3 lugares por fogo.*abaixo de 150 m²/,
    loures:/suspendeu o anexo iv.*t2 e t3 1,5 lugares.*20% publicos/,
    mafra:/150 m² ou em t4.*divergencia/,
    montijo:/coletiva · ate t3 1 lugar por fogo.*t4 ou superior 2 lugares por fogo.*2023.*loteamento urbano.*edificacao isolada/,
    odivelas:/t3 e t4 2 t5 2,5 acima de t5 3.*20%/,
    sintra:/t2 2 t3 e t4 3 t5 ou superior 4.*500 m²/,
    'vila franca de xira':/quadro 8 do anexo i.*120.*300.*20%/,
  };
  if(checks[fixture.municipio])assert.match(parking,checks[fixture.municipio]);
  assert(await report.locator('.lp-r-parking a[href]').count()>0,fixture.municipio+' · fonte de estacionamento em falta');
  if(!['setubal','loures'].includes(fixture.municipio))assert.doesNotMatch(parking,/t4 a t6|30 m² por lugar de ligeiro/);
  assert.equal(findings.includes(warning),gap);
  assert.equal(details.includes(warning),gap);
  const areasOnly=['lisboa','palmela','setubal','sintra','vila franca de xira'].includes(fixture.municipio);
  assert.equal(findings.includes('elementos lineares não disponíveis'),areasOnly);
  assert.equal(details.includes('elementos lineares não disponíveis'),areasOnly);
  assert.equal(await report.locator('a[href*="pedido-extrato-carta-ren-2"]').count(),gap||areasOnly?1:0);
  if (gap) {
    const ref={alcochete:'26638-2026',amadora:'0033200334.pdf',barreiro:'33903391.pdf',loures:'DisplayId=1939',montijo:'1091-2026',sesimbra:'8200-2020'};
    for (const host of [page.locator('#lp-pq-findings'),report]){
      assert.equal(await host.locator('a[href*="'+ref[fixture.municipio]+'"]').count(),1);
    }
    assert.doesNotMatch(findings+details,/Sem incidências (identificadas|devolvidas)/);
    assert.equal(await report.locator('a[href*="delimitacao-da-reserva-ecologica-nacional-ren"]').count(),1);
    // A falta de carta vetorial fica como condição expressa. Sem cenário pela regra, a capacidade continua por determinar; com cenário, a REN aparece como ressalva.
    assert.match(details,/Potencial condicionado — não confirmado|Regime restritivo — admissibilidade por confirmar|Teto pela regra|Depende|Estimado pela envolvente|Referência do PDM|Não admite|Alvará de loteamento|Zona inundável|Solo rústico|Reunião necessária/);
    assert.doesNotMatch(details,/Viabilidade não determinada/);
    assert.match(details,/Sem teto pela regra|Cenário pela regra[\s\S]*REN por confirmar/);
    assert.match(await report.locator('.lp-r-verdict').innerText(),/REN · sem carta vetorial oficial/);
  }
  return item;
}

async function verifyPrint(page, fixture) {
  await page.evaluate(() => { window.print = () => { window.__amlPrintCalled = true; }; });
  await page.locator('#lp-preview-print').click();
  assert(await page.evaluate(() => window.__amlPrintCalled === true), 'O botão da pré-visualização deve chamar a impressão');
  await page.emulateMedia({media: 'print'});
  const print = page.locator('#aml-print');
  assert(await print.isVisible(), 'Conteúdo de impressão em CSS print');
  const text = normalize(await print.innerText());
  assert(text.includes(normalize(fixture.designation)), 'Designação no documento de impressão');
  assert(text.includes('nao foi possivel consultar agora · ren — area vetorial')
    && text.includes('sem teto pela regra'),
    'Suspensão e fonte crítica no documento de impressão');
  const pdf = await page.pdf({path: path.join(output, 'aml-palmela-ren-indisponivel.pdf'),
    preferCSSPageSize: true, printBackground: true});
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.match(pdf.toString('latin1'), /\/Type\s*\/Page\b/, 'O PDF deve conter páginas');
}

export async function openAmlBrowser() {
  const vendor = await loadVendor();
  const browser = await chromium.launch({
    ...(process.env.CHROME_BIN ? {executablePath: process.env.CHROME_BIN} : {channel: 'chrome'}),
    args: ['--disable-background-networking', '--disable-dev-shm-usage', '--dns-prefetch-disable',
      '--host-resolver-rules=MAP * ~NOTFOUND'],
  });
  const problems = [];
  const state = {missingLocal: new Set()};
  try {
    const context = await browser.newContext({
      serviceWorkers: 'block', timezoneId: 'Europe/Lisbon', viewport: {width: 1440, height: 1000},
    });
    // As opções avançadas da ficha abrem-se (os ensaios preenchem-nas) e a escolha de relatório, que é só interface, fica desligada.
    await context.addInitScript(()=>{try{localStorage.setItem('lp-ficha-avancado','1');localStorage.setItem('lp-escolha-relatorio','0');}catch{}});
    await installRoutes(context, state, vendor);
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror', (error) => problems.push(`JavaScript da aplicação: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error' && message.text().startsWith('AML tools:')) problems.push(message.text());
    });
    await page.goto(origin, {waitUntil: 'domcontentloaded'});
    return {page, state, problems, select: (fixture, failRen) => selectPoint(page, state, fixture, failRen),
      preview: () => preview(page), close: () => browser.close()};
  } catch (error) {
    await browser.close();
    throw error;
  }
}

export {fixtures as amlFixtures};

async function closeDialogs(page) {
  for (const [dialog, close] of [
    ['#lp-report-preview', '#lp-preview-close'], ['#lp-report-dialog', '#lp-report-close'],
  ]) {
    if (await page.locator(dialog).isVisible()) await page.locator(close).click();
  }
}

async function verifyInvalidRen({page,state,select}){
  const sample=fixtures.find(f=>f.municipio==='palmela'),bad={...feature(sample),geometry:null};
  const point=page.locator('#lp-point-quick'),areaResult=page.locator('#aml-area-results'),pdf=page.locator('#lp-preview-content');
  const issue=/Resposta parcial · REN — área vetorial[^.]*geometria/i;
  const verify=async scope=>{
    assert.match(await scope.innerText(),issue);
    assert.equal(await scope.locator('.lp-gap a[href$="/ren"]').count(),1);
    assert.doesNotMatch(await scope.innerText(),/Cenário (indicativo|pelo índice global)|500\s*m²/);
  };
  const button=host=>host.getByRole('button',{name:'Repetir só as consultas em falta'});
  try{
    state.renFeature=bad;
    await select(sample);
    await verify(point);
    await preview(page);
    await verify(pdf);
    await closeDialogs(page);
    delete state.renFeature;
    await button(point).click();
    await page.locator('#lp-pq-capacity .lp-pq-big').waitFor();
    assert.doesNotMatch(await point.innerText(),issue);
    assert.equal(state.crusRequests,1);
    await preview(page);
    assert.match(await pdf.locator('.lp-r-capacity').innerText(),/500\s*m²/);
    assert.doesNotMatch(await pdf.innerText(),issue);
    await closeDialogs(page);
    state.renFeature=bad;
    await page.locator('#lp-import-file').setInputFiles({name:'ren.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(sample)))});
    await page.locator('.lp-area-split').waitFor();
    await verify(areaResult);
    await page.locator('#lp-open-pdf').click();
    await page.locator('#lp-report-generate').click();
    await pdf.waitFor();
    await verify(pdf);
    await closeDialogs(page);
    const calls=state.crusRequests;
    await page.selectOption('#lp-area-use',{label:'Indústria / logística'});
    delete state.renFeature;
    await button(areaResult).click();
    await page.locator('.lp-area-split').waitFor();
    assert.equal(state.crusRequests,calls);
    assert.equal(await page.inputValue('#lp-area-use'),'Indústria / logística');
    assert.doesNotMatch(await areaResult.innerText(),issue);
    await page.locator('#lp-open-pdf').click();
    assert.equal(await page.inputValue('#lp-report-use'),'Indústria / logística');
    await page.locator('#lp-report-generate').click();
    await pdf.waitFor();
    assert.doesNotMatch(await pdf.innerText(),issue);
    assert.match(await pdf.innerText(),/Indústria \/ logística/);
    await closeDialogs(page);
    const oldArea=await page.locator('#lp-area-use').elementHandle();
    const other=feature({...sample,pt:[sample.pt[0]+0.0002,sample.pt[1]]});
    await page.locator('#lp-import-file').setInputFiles({name:'outro.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(other))});
    await page.waitForFunction(old=>!old.isConnected,oldArea);
    await page.locator('.lp-area-split').waitFor();
    assert.equal(await page.inputValue('#lp-area-use'),'Habitação');
  }finally{delete state.renFeature;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyRen(harness) {
  const {page, state, problems, select} = harness;
  const palmela = fixtures.find((fixture) => fixture.municipio === 'palmela');
  const quickCapacity = page.locator('#lp-pq-capacity');
  const reportCapacity = page.locator('#lp-preview-content .lp-r-capacity');
  const expectedCapacity = /(?<![\d.,])500\s*m²/u;
  const ren = {municipality: palmela.municipio, areaM2: Number(area)};
  try {
    await select(palmela);
    assert.equal(state.renFailures, 0);
    assert.match(await quickCapacity.innerText(), /Cenário indicativo · índice global/u);
    assert.match(await quickCapacity.locator('.lp-pq-big').innerText(), expectedCapacity);
    await preview(page);
    const reportScenario = reportCapacity.locator('tr').filter({hasText: 'Cenário pelo índice global'});
    assert.match(await reportScenario.innerText(), expectedCapacity);
    ren.control = {quickScenarioM2: 500, reportScenarioM2: 500};
    console.log('Palmela: controlo positivo de 500 m² na ficha rápida e no relatório.');
  } catch (error) {
    problems.push(`Palmela, controlo positivo: ${error.message}`);
  } finally {
    await closeDialogs(page);
  }

  try {
    await select(palmela,'once');
    assert.equal(state.renFailures,2);
    assert.doesNotMatch(await page.locator('#lp-pq-findings').innerText(),/Não foi possível consultar agora · REN/);
    assert.match(await quickCapacity.innerText(),expectedCapacity);
    await select(palmela, true);
    assert.equal(state.renFailures,2,'A falha persistente da REN deve parar na segunda tentativa');
    await verifyIdentity(page, palmela, true);
    const failure=/Não foi possível consultar agora · REN — área vetorial/u;
    assert.match(await page.locator('#lp-pq-findings').innerText(),failure);
    assert.equal(await page.locator('#lp-pq-findings .lp-gap a[href$="/ren"]').count(),1);
    const auditRen = page.locator('#lp-audit li').filter({hasText: 'REN — área vetorial'});
    assert.match(await auditRen.textContent(), /indisponível, não verificado \(HTTP 503\)/u);
    assert.match(await quickCapacity.innerText(), /Capacidade construtiva por confirmar/u);
    assert.doesNotMatch(await quickCapacity.innerText(), expectedCapacity);
    assert.doesNotMatch(await quickCapacity.innerText(), /Cenário indicativo/u);
    assert.equal(await quickCapacity.locator('.lp-pq-big').count(), 0);
    assert.match(await page.locator('#lp-preview-content').innerText(),
      failure);
    assert.equal(await page.locator('#lp-preview-content .lp-gap a[href$="/ren"]').count(),1);
    assert.match(await reportCapacity.innerText(), /Sem teto pela regra/u);
    assert.match(await reportCapacity.innerText(), /Consulta incompleta de «REN — área vetorial»/u);
    assert.doesNotMatch(await reportCapacity.innerText(), expectedCapacity);
    assert.doesNotMatch(await reportCapacity.innerText(), /Cenário (?:base )?pelo índice global/u);
    await verifyPrint(page, palmela);
    ren.failure = {status: 503, requests: state.renFailures, quickBlocked: true, reportBlocked: true,
      printVerified: true, pdf: 'test-output/aml-palmela-ren-indisponivel.pdf'};
    console.log('Palmela: suspensão com HTTP 503 da REN na ficha, no relatório e na impressão.');
    await page.emulateMedia({media:"screen"});
    await closeDialogs(page);
    const requested=[],track=req=>{const path=new URL(req.url()).pathname;if(path.includes('/collections/srup_'))requested.push(path);};
    state.failRen=false;
    const initial=state.crusRequests;
    page.on('request',track);
    try{
      const retry=page.locator('#lp-point-quick').getByRole('button',{name:'Repetir só as consultas em falta'});
      await retry.click({timeout:4000});
      await quickCapacity.locator('.lp-pq-big').waitFor({timeout:5000});
      assert.match(await quickCapacity.innerText(),expectedCapacity);
      assert.equal(state.crusRequests,initial);
      assert.deepEqual(requested,[unavailablePath]);
      assert.equal(await auditRen.count(),1);
      assert.doesNotMatch(await auditRen.textContent(),/indisponível/);
      assert.doesNotMatch(await page.locator('#lp-pq-findings').innerText(),failure);
      assert.equal(await retry.isHidden(),true);
      await preview(page);
      assert.doesNotMatch(await page.locator('#lp-preview-content').innerText(),failure);
      assert.match(await reportCapacity.innerText(),expectedCapacity);
    }finally{page.off('request',track);}
  } catch (error) {
    problems.push(`Palmela, falha da REN: ${error.message}`);
  }finally{await page.emulateMedia({media:"screen"});await closeDialogs(page);}
  return ren;
}

async function verifyReserveSheet({page,select}){
  // Projeção simulada e imagem sintética. Os nove controlos em ortofoto são independentes deste ensaio.
  // Loures passou a ter a REN em vetor da Câmara (18/12/2026): a folha de imagem ensaia-se em Sesimbra.
  const source=fixtures.find(f=>f.municipio==='sesimbra');
  const proj='**/proj4@2.15.0/dist/proj4.js',wms='https://servicos.dgterritorio.pt/SDISNITWMSREN_*/service.svc/get?*';
  const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=800;c.height=470;return c.toDataURL();});
  const project=r=>r.fulfill({contentType:'text/javascript',body:'window.proj4=(_f,_t,p)=>p||{forward:([x,y])=>[-86000+100000*(x-('+source.pt[0]+')),-130000+100000*(y-('+source.pt[1]+'))]}'});
  let calls=0;
  const draw=r=>{
    const params=new URL(r.request().url()).searchParams;
    assert.equal(params.get('LAYERS'),'Carta_da_REN_-_Sesimbra');
    assert.equal(params.get('CRS'),'EPSG:3763');
    assert.deepEqual(params.get('BBOX').split(',').map(Number),calls===2?[-86799,-130470,-85199,-129530]:[-86800,-130470,-85200,-129530]);
    return ++calls===1?r.fulfill({status:503,body:'temporário'}):r.fulfill({contentType:'image/png',body:Buffer.from(image.split(',')[1],'base64')});
  };
  await page.route(proj,project);await page.route(wms,draw);
  const scope=page.locator('#lp-point-quick'),outer=scope.locator('.lp-review-sources');
  const loc=outer.locator('.lp-lx-locator'),pdf=page.locator('#lp-preview-content');
  const check=async failed=>{
    await preview(page);
    assert.equal((await pdf.innerText()).includes('falhou a localização na imagem'),failed);
    assert.equal((await pdf.innerText()).includes("Não foi possível abrir a imagem agora."),failed);
    assert.equal(await pdf.locator('.lp-r-item').filter({hasText:'REN · sem carta vetorial oficial'}).locator('a[href$="REN1511_262020_A1.jpg"]').count(),1);
    assert.match(await pdf.innerText(),/Potencial condicionado — não confirmado|Teto pela regra|Depende|Estimado pela envolvente|Referência do PDM|Não admite|Alvará de loteamento|Zona inundável|Solo rústico|Reunião necessária/);
    await closeDialogs(page);
  };
  try{
    await page.reload({waitUntil:'domcontentloaded'});await select(source);
    assert.equal(calls,0);
    await outer.locator(':scope > summary').click();await loc.locator('summary').click();
    const retry=loc.getByRole('button',{name:'Voltar a abrir a carta'});
    await retry.waitFor();
    assert.match(await loc.innerText(),/Não foi possível abrir a imagem agora/);
    await check(true);
    if(!await outer.evaluate(n=>n.open))await outer.locator(':scope > summary').click();
    if(await loc.evaluate(n=>n.open))await retry.click();
    else await loc.locator('summary').click();
    await loc.locator('canvas').waitFor();
    assert.ok(await retry.isHidden());
    assert.match(await loc.innerText(),/dezenas de metros.*não exclui REN/);
    await check(false);
    await page.locator('#lp-import-file').setInputFiles({name:'teste.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature({...source,pt:[source.pt[0]+.00001,source.pt[1]]})))});
    const card=page.locator('#aml-area-results .lp-decision');
    await card.locator('.lp-area-split').waitFor();
    await card.locator('.lp-coverage>summary').click();
    await card.getByText('Confirmar a carta da REN',{exact:true}).click();
    await card.getByText('Localizar terreno · Sesimbra · alteração de 2020',{exact:true}).click();
    await card.locator('.lp-lx-locator canvas').waitFor();
    assert.equal(calls,3);
  }finally{await closeDialogs(page);await page.unroute(wms,draw);await page.unroute(proj,project);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyRioSheet({page,select}){
  // Atributos e ponto da CRUS 18224. Serviços e geometrias de ensaio simulados.
  const source=fixtures.find(f=>f.municipio==='amadora');
  const row=coverage.municipalities.find(x=>x.municipio==='amadora').rows.find(x=>x.designacao==='Espaço verde urbano protecção e enquadramento');
  const sample={...source,row,designation:row.designacao,sourceDate:row.dataPubOrigem,fid:18224,pt:[-9.21401683,38.77391162]};
  const quick=page.locator('#lp-point-quick'),pdf=page.locator('#lp-preview-content');
  const check=async(host,show)=>{
    assert.equal(await host.locator('a[href$="REN1115_2012_porm.jpg"]').count(),+show);
    assert.equal(await host.locator('a[href$="0033200334.pdf"]').count(),1);
    assert.equal(await host.getByText(/Falta confirmar a conclusão das obras/).count(),+show);
  };
  await select(sample);
  await check(quick,true);
  await quick.locator('.lp-review-sources>summary').click();
  assert.equal(await quick.locator('.lp-lx-locator').count(),2);
  await preview(page);
  await check(pdf,true);
  assert.match(await pdf.innerText(),/Potencial condicionado — não confirmado|Regime restritivo — admissibilidade por confirmar|Teto pela regra|Depende|Estimado pela envolvente|Referência do PDM|Não admite|Alvará de loteamento|Zona inundável|Solo rústico|Reunião necessária/);
  await closeDialogs(page);
  await page.locator('#lp-import-file').setInputFiles({name:'rio.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(sample)))});
  const card=page.locator('#aml-area-results .lp-decision');
  await card.locator('.lp-area-split').waitFor();
  await check(card,true);
  await page.reload({waitUntil:'domcontentloaded'});
  await select(source);
  await check(quick,false);
  await preview(page);await check(pdf,false);
  await closeDialogs(page);
}

async function verifyPlanSheets({page,select}){
  // Coordenadas confrontadas com o município. Os demais serviços e o PNG são simulados.
  const source=fixtures.find(f=>f.municipio==='cascais');
  const point=page.locator('#lp-point-quick'),area=page.locator('#aml-area-results'),report=page.locator('#lp-preview-content');
  const one={...source,pt:[-9.32785,38.71106]};
  const pattern='https://servicos.dgterritorio.pt/**/wmservice.aspx?*';
  const calls=[];
  const image=route=>{
    calls.push(new URL(route.request().url()).searchParams);
    if(calls.length===1)return route.fulfill({status:503,body:'indisponível'});
    return route.fulfill({body:png,contentType:'image/png'});
  };
  await page.route(pattern,image);
  try{
    await select(one);
    const open=point.getByText('Cartografia a conferir (1)');
    await open.click();
    assert.match(await point.innerText(),/Pode ficar fora do plano/);
    const button=point.getByRole('button',{name:'Planta de Implantação'});
    await button.click();await point.getByText(/Falha ao abrir na DGT/).waitFor();
    await preview(page);
    assert.match(await report.innerText(),/Falha ao abrir na DGT · Planta de Implantação/);
    await closeDialogs(page);
    await button.click();await point.getByText(/Imagem da DGT/).waitFor();
    assert.doesNotMatch(await point.innerText(),/Falha ao abrir na DGT/);
    assert.equal(calls.length,2);
    assert.equal(calls[0].get('REQUEST'),'GetMap');
    assert.equal(calls[0].get('LAYERS'),'Planta_de_Implantacao');
    await pq(page,'#lp-pq-area').fill('1400');
    await point.getByText('Cartografia a conferir (1)').waitFor();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.ok(await button.isVisible(),'Manter a lista aberta ao atualizar a análise');
    await pq(page,'#lp-pq-area').fill('1000');
    await button.click();assert.equal(await button.getAttribute('aria-pressed'),'false');
    await point.getByText('Documentos deste plano',{exact:true}).click();
    await point.getByText(/50% de estacionamento no interior dos lotes/).waitFor();
    await preview(page);
    assert.doesNotMatch(await report.innerText(),/Falha ao abrir na DGT/);
    const printed=report.locator('.lp-gap a[href*="GetMap"]');
    assert.equal(await printed.count(),1);
    assert.match(await printed.getAttribute('href'),/1025_1.*Planta_de_Implantacao/);
    await closeDialogs(page);
    await page.locator('#lp-import-file').setInputFiles({name:'simulado.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(one)))});
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    await area.getByText('Cartografia a conferir (1)').waitFor();
    await page.locator('#aml-export').evaluate(b=>b.click());await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor();
    assert.equal(await printed.count(),1);
    await closeDialogs(page);
    for(const [pt,count] of [[[-9.32995,38.709],1],[[-9.333,38.696],2]]){
      await page.reload({waitUntil:'domcontentloaded'});
      await select({...source,pt});
      await point.getByText('Cartografia a conferir ('+count+')').click();
      assert.match(await point.innerText(),/Pode ficar fora do plano/);
    }
    for(const [municipio,pt,names] of [
      ['cascais',[-9.33030,38.709],[]],
      ['amadora',[-9.23481325106676,38.79410931013607],[]],
      ['amadora',[-9.236976,38.779104],['Alto da Mira']],
      ['amadora',[-9.225,38.776],['Zona Nascente']],
      ['amadora',[-9.215715,38.771125],['Quarteirão 51','Quarteirão 52','Zona Nascente']],
      ['sesimbra',[-9.04470327334159,38.563545127922325],['Quinta do Conde']],
      ['sesimbra',[-9.054518,38.557517],['Pinhal do General','Quinta do Conde']]
    ]){
      await page.reload({waitUntil:'domcontentloaded'});
      await select({...fixtures.find(f=>f.municipio===municipio),pt});
      if(!names.length){
        await preview(page);
        for(const root of [point,report])assert.equal(await root.locator('.lp-nearby-sheets').count(),0);
        await closeDialogs(page);
        continue;
      }
      await point.getByText('Cartografia a conferir ('+names.length+')').click();
      const text=await point.locator('.lp-nearby-sheets').innerText();
      for(const name of names)assert.ok(text.includes(name),text);
      await preview(page);
      const printed=await report.locator('.lp-nearby-sheets').innerText();
      for(const name of names)assert.ok(printed.includes(name),printed);
      if(municipio==='amadora'){
        for(const root of [point,report]){
          const sheets=root.locator('.lp-nearby-sheets');
          const expected=names.includes('Zona Nascente')?1:0;
          for(const suffix of ['PU1115_2102012_Zon.jpg','pu1115_2102012_zon_leg.jpg','puazn_aviso_16764_2012.pdf#page=5'])
            assert.equal(await sheets.locator('a[href$="'+suffix+'"]').count(),expected,suffix);
        }
      }
      await closeDialogs(page);
    }
    for(const [pt,process,other] of [
      [[-9.1665311,38.4971813],'2025/PE-PU/5','2025/PE-PU/6'],
      [[-9.0479074,38.548508],'2025/PE-PU/6','2025/PE-PU/5']
    ]){
      await page.reload({waitUntil:'domcontentloaded'});
      const sample={...fixtures.find(f=>f.municipio==='sesimbra'),pt};
      const equipment={...sample,pt:[-9.1621843,38.5023999],designation:'Equipamento'};
      if(process.endsWith('/5')){
        await select(equipment);
        await point.locator('.lp-nearby-sheets').waitFor();
        assert.doesNotMatch(await point.textContent(),/2025\/PE-PU\/5|2025\/PE-POT\/2/);
      }
      await select(sample);
      const verify=async(scope,printed=false)=>{
        const sheets=scope.locator('.lp-nearby-sheets');
        if(!printed)await sheets.locator('summary').first().click();
        const text=await scope.innerText();
        assert.equal(text.split(process).length,2);
        assert.equal(text.split('2025/PE-POT/2').length,2);
        assert.ok(!text.includes(other));
        assert.match(await sheets.innerText(),/Se o plano abranger o terreno/);
        assert.equal(await scope.locator('a[href$="urbanismo/plataforma-digital"]').count(),1);
      };
      await verify(point);await preview(page);await verify(report,true);await closeDialogs(page);
      if(process.endsWith('/5')){
        await page.locator('#lp-import-file').setInputFiles({name:'simulado.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(sample)))});
        await area.locator('.lp-area-split').waitFor();
        await verify(area);
      }
    }
    await page.reload({waitUntil:'domcontentloaded'});
    await select(fixtures.find(f=>f.municipio==='setubal'));
    const soil='a[href$="PDM1512_1292026_Or_C2.1.jpg"]',industry='a[href$="PDM1512_1292026_Co_C3.6.jpg"]';
    await point.locator(soil).waitFor({state:'attached'});
    assert.equal(await point.locator(industry).count(),0);
    await pq(page,'#lp-pq-use').selectOption({label:'Indústria / logística'});
    await point.locator(industry).waitFor({state:'attached'});
    const frame=point.locator('details').filter({has:page.locator(soil)}).filter({hasText:'Ver ponto · C2.1'}).last();
    const sheet='**/PDM1512_1292026_Or_C2.1.jpg';
    let requests=0;
    const fail=r=>{requests++;return r.fulfill({body:png,contentType:'image/png'});};
    await page.route(sheet,fail);
    try{
      await frame.locator('summary').click();
      await frame.getByText(/Não foi possível localizar/).waitFor();
      assert.equal(requests,1);
      assert.equal(await frame.locator('canvas').count(),0);
      assert.equal(await frame.locator('a[href*="C2.1-Classificacao"]').count(),1);
      await preview(page);
      assert.equal(await report.locator(soil).count(),1);
      assert.equal(await report.locator(industry).count(),1);
      assert.equal(await report.locator('a[href*="1512_1292026_"][href$="_leg.jpg"]').count(),2);
      assert.match(await report.innerText(),/Não foi possível localizar a seleção nesta cópia/);
      await closeDialogs(page);
    }finally{await page.unroute(sheet,fail);}
    assert.equal(calls.length,2,'Abertura de imagens só a pedido');
    const terrain=feature(fixtures.find(f=>f.municipio==='setubal'));
    await page.locator('#lp-import-file').setInputFiles({name:'terreno.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(terrain))});
    await area.locator('.lp-area-split').waitFor();
    const use=page.locator('#lp-area-use');
    await use.selectOption({label:'Indústria / logística'});
    assert.equal(await area.locator(industry).count(),1);
    await page.locator('#lp-open-pdf').click();
    await page.locator('#lp-report-generate').click();
    await report.waitFor();
    assert.equal(await report.locator(industry).count(),1);
    await closeDialogs(page);
    await use.selectOption({label:'Habitação'});
    assert.equal(await area.locator(industry).count(),0);
    assert.equal(await area.locator(soil).count(),1);
  }finally{await page.unroute(pattern,image);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyRuleFailure({page,state,select}){
  const f=fixtures.find(x=>x.municipio==='alcochete');
  const uae={...f,designation:'Espaço Urbano de Atividades Económicas - UAE1',sourceDate:'2024-07-30',
    row:{...f.row,classe:'Solo Urbano',categoria:'Espaço de Atividades Económicas',situacaoPdm:'Vigente'}};
  const source='**/data/aml-pdm-parameter-rules.json';
  const point=page.locator('#lp-point-quick'),report=page.locator('#lp-preview-content'),land=page.locator('#aml-area-results');
  let requests=0;
  const fail=async route=>{
    requests++;
    if(requests===1||requests===6)return route.fulfill({status:503,body:'temporário'});
    if(requests>=3&&requests!==4)return route.fallback();
    const data=JSON.parse(await fs.readFile(path.join(root,'data/aml-pdm-parameter-rules.json'),'utf8'));
    data.rules.find(r=>r.municipio==='alcochete'&&r.id==='uae').metrics[0][1]='999%';
    return route.fulfill({json:data});
  };
  const retry=host=>host.getByRole('button',{name:'Repetir consulta das regras'});
  const notice=host=>host.locator('.lp-gap').filter({hasText:'Consultar PDM de Alcochete'});
  await page.route(source,fail);
  try{
    await page.reload({waitUntil:'domcontentloaded'});
    await select(uae);
    await pq(page,'#lp-pq-use').selectOption({label:'Indústria / logística'});
    await retry(point).waitFor();
    assert.match(await notice(point).innerText(),/Não foi possível carregar as regras/);
    const count=state.crusRequests;
    await preview(page);
    assert.equal(await notice(report).locator('a[href*="cm-alcochete.pt"]').count(),1);
    assert.doesNotMatch(await report.innerText(),/Ocupação até 50%|ABC com 1 piso = 500/);
    assert.equal(requests,1);
    await closeDialogs(page);
    await retry(point).click();
    await notice(point).getByText(/incompleto ou é de outra versão/).waitFor();
    await preview(page);
    assert.doesNotMatch(await report.innerText(),/999%|ABC com 1 piso = 500/);
    await closeDialogs(page);
    await retry(point).click();await notice(point).waitFor({state:'detached'});
    assert.equal(state.crusRequests,count);
    await preview(page);
    assert.match(await report.innerText(),/ABC com 1 piso = 500/);
    assert.equal(await notice(report).count(),0);
    await closeDialogs(page);
    await page.reload({waitUntil:'domcontentloaded'});
    await select(fixtures.find(x=>x.municipio==='amadora'));
    assert.equal(await retry(point).count(),0);
    await select(uae);
    await page.locator('#lp-import-file').setInputFiles({name:'simulado.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(uae)))});
    await retry(land).waitFor();
    await page.locator('#aml-export').evaluate(b=>b.click());await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor();
    assert.match(await notice(report).innerText(),/ficheiro das regras/);
    await closeDialogs(page);await retry(land).click();await notice(land).waitFor({state:'detached'});
    assert.equal(requests,5);
    const sample=fixtures.find(x=>x.municipio==='mafra');
    await page.reload({waitUntil:'domcontentloaded'});
    await select(sample);
    await page.locator('#lp-import-file').setInputFiles({name:'simulado.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(sample)))});
    await retry(land).waitFor();
    assert.equal(await land.getByText(/Simular parâmetros do PDM/).count(),0);
    await retry(land).click();
    await land.getByText(/Simular parâmetros do PDM/).waitFor();
    assert.doesNotMatch(await land.textContent(),/Regras do PDM por confirmar/);
  }finally{await page.unroute(source,fail);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyMissingDocuments({page,select}){
  const paths=['aml-document-library.json','aml-document-library-supplement.json','aml-snit-reconciliation.json','aml-ue-verified-sources.json'];
  const counts=new Map();
  let failed=new Set([paths[0],paths[2],paths[3]]);
  let release;
  const waiting=new Promise(resolve=>{release=resolve;});
  const handler=async route=>{
    const key=new URL(route.request().url()).pathname.split('/').pop();
    if(!paths.includes(key))return route.fallback();
    counts.set(key,1+(counts.get(key)||0));
    if(key===paths[2]&&!failed.has(key))await waiting;
    if(!failed.has(key))return route.fallback();
    if(key===paths[2])return route.fulfill({json:{candidates:[]}});
    return route.fulfill({status:503,body:'temporariamente indisponível'});
  };
  const filter='**/data/aml-*.json';
  const notice='Documentos do município';
  const button=host=>host.getByRole('button',{name:'Voltar a carregar documentos'});
  const check=async(host,expected=true)=>{
    const row=host.locator('.lp-gap').filter({hasText:notice});
    assert.equal(await row.count(),Number(expected));
    if(expected)assert.equal(await row.locator('a[href*="dgterritorio"]').count(),1);
  };
  try{
    await page.route(filter,handler);await page.reload({waitUntil:'domcontentloaded'});
    const fixture=fixtures.find(f=>f.municipio==='palmela');
    await select(fixture);
    const point=page.locator('#lp-point-quick'),area=page.locator('#aml-area-results'),report=page.locator('#lp-preview-content');
    await button(point).waitFor();await check(point);
    await preview(page);await check(report);await closeDialogs(page);
    failed.delete(paths[0]);
    await button(point).click();
    await page.waitForFunction(()=>document.querySelector('#lp-point-quick [data-docs-pending] button:not(:disabled)')?.textContent.includes('Voltar a carregar'));
    await check(point);
    await page.locator('#lp-import-file').setInputFiles({name:'simulado.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(fixture)))});
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    await check(area);
    const exportArea=async()=>{
      await page.locator('#aml-export').evaluate(b=>b.click());await page.locator('#lp-report-generate').click();
      await page.locator('#lp-report-preview').waitFor();
    };
    await exportArea();await check(report);await closeDialogs(page);
    failed.delete(paths[2]);
    await button(area).click();
    await area.locator('.lp-gap button:disabled').filter({hasText:'A carregar'}).waitFor();
    await check(area);
    release();
    await area.locator('.lp-gap').filter({hasText:notice}).waitFor({state:'detached'});
    await check(area,false);
    await exportArea();await check(report,false);await closeDialogs(page);
    assert.deepEqual(paths.slice(0,3).map(p=>counts.get(p)),[2,1,3]);
  }finally{release();await page.unroute(filter,handler);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyLisbonPlans({page,select,state}){
  // Identificadores municipais reais. As geometrias e a sobreposição são simuladas.
  const lisboa=fixtures.find(f=>f.municipio==='lisboa');
  const hit=(COD_SIG,NOME)=>({...feature(lisboa),properties:{COD_SIG,NOME,ESTADO:'Eficaz',DATAPUBLICACAO:'09-07-2020'}});
  const pp=hit('189','Zona do Recinto da Expo 98 (PP 2)\r\n'),pu=hit('064','Expo');
  const check=async (withPP,area=false)=>{
    const origin=page.locator(area?'#aml-area-results':'#lp-point-quick');
    const notice='a[href$="/detalhe/pp2-zona-do-recinto-da-expo-98"]';
    assert.equal(await origin.locator('.lp-gap '+notice).count(),Number(withPP));
    assert.equal(await origin.locator('a[href$="PDM1106_1312020_Or_7.jpg"]').count(),0);
    if(area){
      await page.locator('#aml-export').evaluate(b=>b.click());
      await page.locator('#lp-report-generate').click();
      await page.locator('#lp-report-preview').waitFor();
    }else await preview(page);
    const report=page.locator('#lp-preview-content');
    assert.equal(await report.locator('.lp-gap '+notice).count(),Number(withPP));
    assert.equal(await report.locator('a[href$="PDM1106_1312020_Or_7.jpg"]').count(),0);
    assert.equal(await report.locator('a[href$="0037500380.pdf"]').count(),1,'PU EXPO');
    assert.equal(await report.locator('a[href$="0039200393.pdf"]').count(),Number(withPP),'PP2');
    assert.equal(await report.locator('a[href$="0041000410.pdf"]').count(),0,'PP3 não identificado');
    for(const [piece,count] of [['#page=1',1],['#page=12',1],['#page=40',Number(withPP)],['#page=44',Number(withPP)],['#page=33',0],['#page=25',0],['#page=18',0]]){
      assert.equal(await report.locator('a[href$="00140059.pdf'+piece+'"]').count(),count,piece);
    }
    assert.equal(await report.locator('a[href$="PP1106_022000_Imp_01.jpg"]').count(),Number(withPP));
    assert.equal(await report.locator('a[href$="PU1106_872022_Zon_01.jpg"]').count(),1);
    const text=await report.innerText();
    assert.match(text,/Data de publicação/);
    assert.doesNotMatch(text,/Aprovação\s*09-07-2020|Vale de Santo António|Coletiva · abaixo de T3/);
    assert.match(text,/regras de estacionamento dos planos/);
    await closeDialogs(page);
  };
  try{
    for(const code of ['009','099']){
      const plan=hit(code,'Alcântara');
      Object.assign(plan.properties,{PUBLICACAO:'DR 37, II Série, Aviso  2026/2015',DATAPUBLICACAO:'23-02-2015'});
      state.lisbonPlans={0:[],1:[plan]};
      await select(lisboa);
      const n=Number(code==='009');
      assert.equal(await page.locator('#lp-point-quick .lp-gap').filter({hasText:'64354'}).count(),n);
      await preview(page);
      const report=page.locator('#lp-preview-content');
      for(const id of ['66567213','182310166'])assert.equal(await report.locator('a[href$="-'+id+'"]').count(),n);
      assert.equal(await report.locator('.lp-gap').filter({hasText:'64354'}).count(),n);
      await closeDialogs(page);
    }
    state.lisbonPlans={0:[pp],1:[pu]};
    await select(lisboa);await check(true);
    await page.locator('#lp-import-file').setInputFiles({
      name:'lisboa-simulada.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(lisboa))),
    });
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    await check(true,true);
    await page.reload({waitUntil:'domcontentloaded'});
    state.lisbonPlans={0:[hit('999',pp.properties.NOME)],1:[pu]};
    await select(lisboa);await check(false);
    for(const [code,name,act,file] of [
      ['187','Av. José Malhoa','11549/2021','0023900251.pdf#page=5'],
      ['180','Reabilitação Urbana das Janelas Verdes','14521/2021','0034000375.pdf']
    ]){
      await page.reload({waitUntil:'domcontentloaded'});
      const plan=hit(code,name);plan.properties.PUBLICACAO='Aviso n.º '+act;
      state.lisbonPlans={0:[plan],1:[]};
      await select(lisboa);
      const link='a[href$="'+file+'"]';
      assert.equal(await page.locator('#lp-point-quick .lp-gap '+link).count(),1);
      await preview(page);
      assert.equal(await page.locator('#lp-preview-content '+link).count(),1);
      assert.equal(await page.locator('#lp-preview-content a[href$="14521-2021-168786374"]').count(),0);
      assert.equal(await page.locator('#lp-preview-content .lp-gap '+link).innerText().then(s=>s.replace(/\s*↗$/,'')),'Aviso '+act);
      await closeDialogs(page);
    }
    // Atributos da camada municipal. Geometria simulada, com divergências de publicação reproduzidas.
    for(const [code,name,notice,date,document,correction,change] of [
      ['148','Calçada das Lajes','DR N.º 53, 2.ª série, Aviso nº 18849/2021','06-10-2021','0022600244.pdf#page=1','n.º 194'],
      ['143','Aterro da Boavista Nascente','DR nº130, 2ª série H, Aviso nº 126327/2021','07-07-2021','0035300394.pdf#page=20','12632/2021'],
      ['163','Reabilitação Urbana da Madragoa','Aviso nº8302/2016','01-07-2016','2044620461.pdf#page=2','47/2022','0035400356.pdf'],
      ['190','Campus de Campolide','Aviso 9664/2014','26-08-2014','9664_2014.pdf#page=2','73/2022','0041500419.pdf']
    ]){
      await page.reload({waitUntil:'domcontentloaded'});
      const plan=hit(code,name);Object.assign(plan.properties,{PUBLICACAO:notice,DATAPUBLICACAO:date});
      state.lisbonPlans={0:[plan],1:[]};
      await select(lisboa);
      const link='a[href$="'+document+'"]';
      assert((await page.locator('#lp-point-quick .lp-gap').filter({has:page.locator(link)}).innerText()).includes(correction));
      const lots=page.locator("#lp-point-quick .lp-campus select");
      assert.equal(await lots.count(),Number(code==="190"));
      if(code==="190"){
        assert.equal(await lots.inputValue(),"");
        assert.equal(await lots.locator("option").count(),10);
        await lots.selectOption("LE1b");
        const box=page.locator("#lp-point-quick .lp-campus");
        assert.match((await box.innerText()).replace(/\s/g,""),/9000m²dehabitação·até60fogos.*10700m²/);
        await lots.selectOption("LE2b");
        assert.match((await box.innerText()).replace(/\s/g,""),/5790m²dehabitação·até39fogos.*7890m².*142lugarespúblicos.*284privados/);
      }
      await preview(page);
      const report=page.locator('#lp-preview-content');
      assert.equal(await report.locator(link).count(),1,name);
      if(code==="190"){
        const box=report.locator(".lp-campus");
        assert.equal(await box.count(),1);
        assert.match(await box.innerText(),/LE2b/);
        assert.equal(await report.locator(".lp-r-parking").count(),0);
      }
      assert.equal(await report.locator('a[href*="am-lisboa.pt/301000/"]').count(),Number(code==="190"),name);
      assert.equal(await report.locator('a[href*="am-lisboa.pt/documentos/"]').count(),0,name);
      if(change)assert.equal(await report.locator('a[href$="'+change+'"]').count(),1,name);
      assert((await report.innerText()).includes(correction));
      assert.equal(await report.locator('a[href*="lisboa.pt/fileadmin/portal/temas/urbanismo/planos_pormenor/"]').count(),0);
      if(code==='143')assert.match(await report.innerText(),/Confirme as plantas e anexos/);
      await closeDialogs(page);
      if(code==="190"){
        await select({...lisboa,pt:[lisboa.pt[0]+.0001,lisboa.pt[1]]});
        assert.equal(await lots.inputValue({timeout:3000}),"");
        assert.doesNotMatch(await page.innerText("#lp-point-quick .lp-campus"),/39 fogos/);
      }
    }
  }finally{state.lisbonPlans=null;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyUnreadableClassification({page,select}){
  const f=fixtures.find(x=>x.municipio==='palmela'),url='**/collections/crus/items?*';
  const invalid=route=>route.fulfill({json:collection([feature(f),{...feature(f),id:999,geometry:null}]),headers:cors});
  const message=/a aplicação não conseguiu interpretar os dados recebidos/i;
  const quick=page.locator('#lp-point-quick');
  const report=page.locator('#lp-preview-content');
  await page.route(url,invalid);
  try{
    await page.locator('#aml-search').evaluate((form,[x,y])=>{
      form.querySelector('#aml-coord').value=y+', '+x;
      form.requestSubmit();
    },f.pt);
    await quick.getByText(message).waitFor();
    assert.doesNotMatch(await quick.innerText(),/não foi possível consultar agora|Cenário indicativo/);
    await pq(page,'#lp-pq-area').fill(area);
    await preview(page);
    assert.match(await report.innerText(),message);
    assert.doesNotMatch(await report.innerText(),/Cenário (base )?pelo índice global/);
    await closeDialogs(page);
    await page.locator('#lp-import-file').setInputFiles({
      name:'resposta-invalida.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(f))),
    });
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    const status=page.locator('#aml-area-results .lp-decision');
    assert.match(await status.innerText(),message);
    assert.doesNotMatch(await status.innerText(),/Cenário indicativo/);
    await page.locator('#aml-export').evaluate(b=>b.click());
    await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor();
    assert.match(await report.innerText(),message);
    assert.doesNotMatch(await report.innerText(),/Cenário (base )?pelo índice global/);
    await closeDialogs(page);
  }finally{await page.unroute(url,invalid);}
  await select(f);
  assert.doesNotMatch(await quick.innerText(),message);
  const retry=quick.getByRole('button',{name:'Repetir consulta do ponto'});
  const unavailable=route=>route.fulfill({status:503,headers:cors,body:''});
  await page.route(url,unavailable);
  try{
    await page.locator('#aml-search').evaluate((form,[x,y])=>{
      form.querySelector('#aml-coord').value=y+', '+x;
      form.requestSubmit();
    },f.pt);
    await retry.waitFor({timeout:8000});
    await pq(page,'#lp-pq-area').fill('1234');
  }finally{await page.unroute(url,unavailable);}
  await retry.click();
  await page.locator('#lp-pq-zone b').waitFor({timeout:8000});
  assert.equal(await retry.count(),0);
  assert.equal(await pq(page,'#lp-pq-area').inputValue(),'1234');
  assert.doesNotMatch(await quick.innerText(),/não foi possível consultar agora.*SNIT/);
}

async function verifyLisbonSheet({page,select}){
  // Coordenadas reais, vetores da CML; CRUS e restantes consultas simuladas.
  const sample=fixtures.find(f=>f.municipio==='lisboa');
  const result=page.locator('#lp-point-quick .lp-lx-result');
  for(const [zone,x,y] of [['A',-9.099,38.768],['B',-9.098789,38.769731],['C',-9.128747,38.731566],['D',-9.14,38.73]]){
    await select({...sample,pt:[x,y]});
    await result.filter({hasText:'Zona '+zone+' no ponto'}).waitFor({state:'attached',timeout:6000});
  }
  await preview(page);
  const pdf=page.locator('#lp-preview-content .lp-lx-result');
  assert.match(await pdf.textContent(),/Zona D no ponto/);
  await closeDialogs(page);
  const area=feature({...sample,pt:[-9.14,38.73]});
  await page.locator('#lp-import-file').setInputFiles({name:'lx.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(area))});
  await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
  const summary=page.locator('#aml-area-results .lp-lx-result');
  await summary.filter({hasText:'Zona D indicativa'}).waitFor({state:'attached',timeout:6000});
  await page.locator('#aml-export').evaluate(b=>b.click());
  await page.click('#lp-report-generate');
  await page.locator('#lp-report-preview').waitFor();
  assert.equal(await summary.textContent(),'Estacionamento · '+await pdf.textContent());
  await closeDialogs(page);
  await page.reload({waitUntil:'domcontentloaded'});
}

async function verifyZoneGap({page,select}){
  // Atributos do catálogo, geometrias e sobreposições simuladas.
  const lisboa=fixtures.find(f=>f.municipio==='lisboa');
  const row=coverage.municipalities.find(m=>m.municipio==='lisboa').rows.find(r=>r.designacao==='Estuário');
  const f={...lisboa,row,designation:row.designacao,sourceDate:row.dataPubOrigem};
  const link='a[href$="PDM1106_1142023_Or_1.jpg"]';
  const notice=/«Estuário» não identifica uma categoria/;
  const quick=page.locator('#lp-point-quick');
  await select(f);
  assert.match(await quick.innerText(),notice);
  assert.equal(await quick.locator('.lp-lx-locator').count(),0);
  assert.equal(await quick.locator(link).count(),1);
  await page.locator('#lp-pq-pdf').click();
  assert.ok(await page.locator('#lp-report-parking').isHidden());
  await page.locator('#lp-report-generate').click();
  await page.locator('#lp-report-preview').waitFor();
  const report=page.locator('#lp-preview-content');
  assert.match(await report.innerText(),notice);
  assert.match(await report.locator('.lp-r-parking').innerText(),/dotação depende/);
  assert.equal(await report.locator(link).count(),1);
  await closeDialogs(page);
  await select(lisboa);
  assert.equal(await quick.locator(link).count(),0);
  const locator=quick.locator('.lp-lx-locator'),sheet='**/PDM1106_1312020_Or_7.jpg';
  let calls=0;
  const fail=route=>{calls++;return route.abort('failed');};
  await page.route(sheet,fail);
  try{
    assert.equal(await locator.locator('canvas').count(),0);
    await locator.locator('summary').click();
    await locator.getByText(/Não foi possível localizar a seleção/).waitFor();
    assert.equal(calls,1);
    assert.equal(await locator.locator('canvas').count(),0);
    assert.equal(await quick.locator('a[href$="PDM1106_1312020_Or_7.jpg"]').count(),1);
  }finally{await page.unroute(sheet,fail);}
  await page.locator('#lp-pq-pdf').click();
  assert.ok(await page.locator('#lp-report-parking').isVisible());
  await page.locator('#lp-report-generate').click();
  await page.locator('#lp-report-preview').waitFor();
  assert.match(await report.innerText(),/não foi possível localizar a seleção na folha 7/);
  assert.equal(await report.locator('a[href$="PDM1106_1312020_Or_7.jpg"]').count(),1);
  assert.equal(await report.locator('.lp-lx-locator').count(),0);
  await closeDialogs(page);
}

async function verifyPermitLookup({page,select}){
  const search=page.getByRole('searchbox',{name:'Pesquisar registos'});
  const results=page.locator('#lp-library-main .lp-library-entry');
  const quick=page.locator('#lp-point-quick');
  const open=async (town,city)=>{
    await quick.getByText(city==='setubal'?/^Consultar (planos e )?alvarás de Setúbal$/: 'Consultar alvarás de '+town,{exact:true}).click();
    await quick.getByRole('button',{name:'Pesquisar na biblioteca'}).click();
    await search.waitFor();
    assert.equal(await page.locator('#lp-library-main select[aria-label="Concelho"]').inputValue(),city);
  };
  const setubal=fixtures.find(x=>x.municipio==='setubal');
  const report=page.locator('#lp-preview-content'),notice='A lista local de alvarás não abriu.';
  const path='**/data/setubal-loteamentos-compromissos.json',fail=r=>r.abort('failed');
  let seixal=0;
  const count=r=>{if(r.url().includes('seixal-loteamentos-sig'))seixal++;};
  page.on('request',count);
  await page.route(path,fail);
  try{
    await page.reload({waitUntil:'domcontentloaded'});
    await select(setubal);
    await preview(page);
    for(const scope of [quick,report])assert.ok(await scope.getByText(notice,{exact:true}).isVisible());
    await closeDialogs(page);
    await open('Setúbal','setubal');
    await search.fill('1/75');
  }finally{await page.unroute(path,fail);}
  await page.locator('#lp-library-main').getByRole('button',{name:'Tentar de novo'}).click();
  await search.waitFor();
  page.off('request',count);
  assert.equal(seixal,1);
  assert.equal(await search.inputValue(),'1/75');
  assert.equal(await page.locator('#lp-library-main [aria-label="Tipo de registo"]').inputValue(),'Loteamentos / alvarás');
  assert.equal(await results.count(),2);
  assert.equal(await results.locator('a[href$="pdf#page=9"]').count(),2);
  await page.locator('#lp-close-library').click();
  await preview(page);
  for(const scope of [quick,report])assert.equal(await scope.getByText(notice,{exact:true}).isVisible(),false);
  assert.doesNotMatch(await report.innerText(),/01\/75|Pesquisar na biblioteca/);
  for(const scope of [quick,report])for(const part of ['A7-Compromissos-Urbanisticos','certidao-de-alvara-de-loteamento','consulta-de-processo-artigo-110'])
    assert.equal(await scope.locator('a[href*="'+part+'"]').count(),1,part);
  await closeDialogs(page);
  const od=fixtures.find(x=>x.municipio==='odivelas');
  const route='**/UrbanismoINTERnet/MapServer**';
  const unavailable=r=>r.abort('failed');
  await page.route(route,unavailable);
  try{
    await select(od);
    await open('Odivelas','odivelas');
    await search.fill('1/77 arroja');
    assert.equal(await results.count(),1);
    await page.locator('#lp-close-library').click();
    await preview(page);
    for(const scope of [quick,report])assert.equal(await scope.locator('a[href$="mapas-interativos-e-alvaras-de-loteamento"]').count(),1);
    await closeDialogs(page);
  }finally{await page.unroute(route,unavailable);}
  await select(od);
  assert.equal(await quick.locator('a[href$="mapas-interativos-e-alvaras-de-loteamento"]').count(),0);
}

async function verifyMunicipalGap({page,select}) {
  const palmela=fixtures.find(f=>f.municipio==='palmela');
  const pattern='https://geoportal.cm-palmela.pt/arcgis/rest/services/**';
  const unavailable=route=>route.abort('failed');
  const notice=/Palmela · Não foi possível consultar agora · /i;
  const link='a[href*="alvaras-de-loteamento-consulte-no-menu-balcao-unico"]';
  await page.route(pattern,unavailable);
  try{
    await select(palmela);
    const quick=page.locator('#lp-point-quick');
    assert.match(await quick.innerText(),notice);
    assert.equal(await quick.locator(link).count(),1);
    assert.doesNotMatch(await quick.innerText(),/Cenário indicativo|Lote cartográfico/);
    const details=quick.getByText('Ver camadas afetadas',{exact:true});
    for(const entry of await details.all())await entry.click();
    assert.match(await quick.innerText(),/Lotes de alvará — parâmetros por lote/);
    await preview(page);
    const report=page.locator('#lp-preview-content');
    assert.match(await report.innerText(),notice);
    assert.match(await report.locator(".lp-r-identity").innerText(),/Solo · cartografia/);
    assert.equal(await report.locator(".lp-r-identity ~ .lp-gaps").count(),1);
    assert.doesNotMatch(await report.locator(".lp-gaps").innerText(),/Sem resposta ·/);
    assert.match(await report.locator(".lp-r-layer-details").innerText(),/Sem resposta ·/);
    assert.equal(await report.locator(link).count(),1);
    assert.doesNotMatch(await report.innerText(),/Cenário pelo índice global|Lote cartográfico/);
    await closeDialogs(page);
    await page.locator('#lp-import-file').setInputFiles({
      name:'falha-municipal.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(palmela))),
    });
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    const status=page.locator('#aml-area-results .lp-decision');
    assert.match(await status.innerText(),notice);
    assert.doesNotMatch(await status.innerText(),/Simular parâmetros/);
    await page.locator('#aml-export').evaluate(b=>b.click());
    await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor();
    assert.match(await report.innerText(),notice);
    assert.doesNotMatch(await report.innerText(),/Cenário base pelo índice global/);
    await page.evaluate(()=>{window.print=()=>{};});
    await page.locator('#lp-preview-print').click();
    await page.emulateMedia({media:'print'});
    const print=page.locator('#aml-print');
    assert.match(await print.innerText(),notice);
    assert.equal(await print.locator(link).count(),1);
    console.log('Consulta municipal simulada indisponível. Aviso e ligação no ponto, no perímetro e na impressão.');
    await page.emulateMedia({media:'screen'});
    await closeDialogs(page);
    await page.unroute(pattern,unavailable);
    const calls=[],watch=req=>calls.push(req.url());
    page.on('request',watch);
    try{
      const retry=status.getByRole('button',{name:'Repetir só as consultas em falta'});
      await retry.click({timeout:4000});
      await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
      assert.ok(calls.some(url=>url.includes('geoportal.cm-palmela.pt/arcgis/rest/services/')));
      assert.equal(calls.filter(url=>url.includes('ogcapi.dgterritorio.gov.pt/collections/')).length,0);
      assert.equal(await status.locator('.lp-area-class').count(),1);
      assert.equal(await retry.count(),0);
      assert.doesNotMatch(await status.innerText(),notice);
      assert.match(await status.innerText(),/Simular parâmetros/);
      await page.locator('#aml-export').evaluate(b=>b.click());
      await page.locator('#lp-report-generate').click();
      await page.locator('#lp-report-preview').waitFor();
      assert.doesNotMatch(await report.innerText(),notice);
      await closeDialogs(page);
    }finally{page.off('request',watch);}
  }finally{
    await page.emulateMedia({media:'screen'});
    await page.unroute(pattern,unavailable);
    await page.reload({waitUntil:'domcontentloaded'});
  }
  await select(palmela);
  assert.doesNotMatch(await page.locator('#lp-point-quick').innerText(),notice);
  assert.match(await page.locator('#lp-pq-capacity').innerText(),/Cenário indicativo/);
}

async function verifyRanParcel({page,select}){
  const sample=fixtures.find(f=>f.municipio==='lisboa');
  await select(sample);
  try{
    await page.locator('#lp-import-file').setInputFiles({
      name:'ran-simulada.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(sample))),
    });
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    const results=page.locator('#aml-area-results'),warning=/RAN · sem carta vetorial oficial em Lisboa/;
    assert.match(await results.locator('.lp-decision').innerText(),warning);
    const audit=await results.locator('.lp-area-audit').textContent();
    assert.match(audit,/RAN — área vetorial\s*Sem carta vetorial oficial · peça a delimitação/);
    assert.doesNotMatch(audit,/RAN — área vetorial\s*0 m²/);
    await page.locator('#aml-export').evaluate(b=>b.click());
    await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor();
    assert.match(await page.locator('#lp-preview-content').innerText(),warning);
    await page.evaluate(()=>{window.print=()=>{};});
    await page.locator('#lp-preview-print').click();
    await page.emulateMedia({media:'print'});
    assert.match(await page.locator('#aml-print').innerText(),warning);
  }finally{
    await page.emulateMedia({media:'screen'});
    await page.reload({waitUntil:'domcontentloaded'});
  }
}

async function verifyCaves({page,select,state}){
  const base=fixtures.find(f=>f.municipio==='setubal');
  const sample={...base,designation:'Solo Urbano - Espaços Habitacionais Consolidados — Tipo I',
    row:{...base.row,classe:'Solo Urbano',categoria:'Espaço Habitacional'},sourceDate:'2025-01-28'};
  const polygon=feature(sample),parcel={...polygon,id:'mock-cave',properties:{}};
  const pattern='**/collections/cadastro/items?*',reply=r=>r.fulfill({headers:cors,json:collection([parcel])});
  const field=page.locator('#lp-cave-percent'),out=page.locator('#lp-cave-results'),original=page.viewportSize();
  await page.route(pattern,reply);
  const open=async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await select(sample);
    await page.locator('#lp-cad-offer').getByText('Analisar terreno').click({timeout:4000});
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    await page.locator('#aml-export').evaluate(b=>b.click());
    assert(await page.locator('#lp-report-point-help').isHidden());
  };
  try{
    await open();
    assert.equal(await field.inputValue(),'70');
    assert.match(await out.innerText(),/Não fixa a implantação/);
    await page.setViewportSize({width:320,height:680});
    await page.locator('#lp-storeys summary').click();
    assert.equal(await page.locator('#lp-footprint-test').inputValue(),'');
    await page.locator('#lp-copy-floor').click();
    await page.locator('#lp-floor-cap').fill('4');
    assert.match(await page.locator('#lp-floor-live').innerText(),/ABC potencial.*4 pisos/);
    assert(await page.locator('#lp-report-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await field.fill('50');
    assert.equal(await page.locator('#lp-footprint-test').inputValue(),'70');
    assert.equal(await page.locator('#lp-copy-floor').isHidden(),false);
    assert.doesNotMatch(await out.innerText(),/Hipótese de 70%/);
    assert.match(await out.innerText(),/inferior a 70%/);
    assert.equal(await page.locator('#lp-park-p0').inputValue(),'');
    assert.equal(await page.locator('#lp-report-imp').inputValue(),'');
    const before=await out.locator('table').innerText();
    await page.locator('#lp-report-generate').click();
    const section=page.locator('#lp-preview-content .lp-cave-print');
    await section.waitFor({timeout:6000});
    assert.equal(await section.locator('table').innerText(),before);
    assert.match(await section.innerText(),/50% de/);
    assert(await section.locator('a[href*="15851-2025"]').count());
    assert.match(await page.locator('#lp-preview-content .lp-r-capacity').innerText(),/70%.*cópia pontual/);
    await closeDialogs(page);
    await page.setViewportSize(original);
    const flooded='**/Diretiva60CE2007_2ciclo_v2/MapServer/230/query*';
    const risk=r=>r.fulfill({headers:cors,json:collection([polygon])});
    await page.route(flooded,risk);
    try{
      await open();
      assert(await field.isDisabled());
      assert.match(await out.innerText(),/Possível inundação/);
      assert.equal(await out.locator('table').count(),0);
      await closeDialogs(page);
    }finally{await page.unroute(flooded,risk);}
    state.renFeature={...polygon,properties:{tipologia:'Zonas ameaçadas pelas cheias'}};
    await open();
    assert(await field.isDisabled());
    await closeDialogs(page);
    delete state.renFeature;
    state.testZones=[{...polygon,properties:{...polygon.properties,designacao_no_plano:'Outra classe'}}];
    await open();
    assert.equal(await field.inputValue(),'');
    await closeDialogs(page);
    delete state.testZones;
    await page.reload({waitUntil:'domcontentloaded'});
    await select(sample);
    await pq(page,'#lp-pq-area').fill('1699.03');
    await page.locator('#lp-pq-pdf').click();
    assert.equal(await field.inputValue(),'');
    await page.locator('#lp-caves summary').click();
    await field.fill('70');
    assert.deepEqual(await out.locator('td').allTextContents(),['39','33','29','78','66','58']);
    await field.fill('101');
    assert.equal(await out.locator('td').count(),0);
    await field.fill('');
    await closeDialogs(page);
  }finally{delete state.testZones;delete state.renFeature;await page.setViewportSize(original);await page.unroute(pattern,reply);}
}

async function verifyToolbarPress({page,state}){
  const initial=page.viewportSize(),sample=fixtures.find(f=>f.municipio==='palmela');
  // Fazer chegar a última camada ou a sugestão de parcela entre pressionar e soltar.
  for(const [width,delayed] of [[1440,false],[390,false],[390,true]])for(const cad of [false,true]){
    const touch=width===390?await page.context().newCDPSession(page):null;
    const pattern=cad?'**/collections/cadastro/items?*':'**/GestaoUrbanistica/MapServer/0/query?*';
    const properties=cad?{}:{objectid:1250,nprocesso:'L-33/87',numalvara:'173',sitproc:'Emissão de Alvará'};
    let release;
    const pending=new Promise(resolve=>release=resolve);
    const reply=async route=>{
      await pending;
      await route.fulfill({headers:cors,json:collection([{...feature(sample),properties}])});
    };
    try{
      if(touch){
        await touch.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});
        await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
      }else await page.setViewportSize({width,height:844});
      await page.reload({waitUntil:'domcontentloaded'});
      Object.assign(state,{fixture:sample,failRen:false,crusRequests:0,renFailures:0});
      await page.route(pattern,reply);
      const start=page.waitForRequest(pattern,{timeout:6000});
      const done=()=>page.locator('#out .lp-context-check').filter({hasText:/Consulta das fontes configuradas concluída|Consulta parcial/}).waitFor();
      await page.locator('#aml-search').evaluate((form,pt)=>{
        form.querySelector('#aml-coord').value=pt[1]+', '+pt[0];
        form.requestSubmit();
      },sample.pt);
      await start;
      if(cad)await done();
      else await page.waitForFunction(()=>{
        const s=document.querySelector('#out .lp-context-check')?.textContent?.match(/(\d+)\s*\/\s*(\d+)/);
        return !!s&&Number(s[1])===Number(s[2])-1;
      });
      const button=page.locator('#lp-open-pdf'),before=await button.boundingBox();
      const point={x:Math.round(before.x+before.width/2),y:Math.round(before.y+before.height/2)};
      if(delayed)await button.dispatchEvent('pointerdown',{isPrimary:true,pointerType:'touch',pointerId:29,button:0});
      else if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      else{await page.mouse.move(point.x,point.y);await page.mouse.down();}
      release();
      if(cad)await page.waitForFunction(()=>!document.querySelector('#lp-cad-offer').hasAttribute('aria-busy'));
      else await done();
      const after=await button.boundingBox();
      if(delayed){
        // Reproduzir um clique de compatibilidade posterior à atualização visual.
        await button.dispatchEvent('pointerup',{isPrimary:true,pointerType:'touch',pointerId:29,button:0});
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal((await button.boundingBox()).y,before.y,'O botão deslocou-se antes do clique de compatibilidade');
        await page.mouse.click(point.x,point.y);
      }else if(touch)await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      else await page.mouse.up();
      assert.equal(before.y,after.y,'O botão da ficha deslocou-se durante o gesto');
      await page.locator('#lp-report-dialog').waitFor().catch(error=>{
        throw new Error('Ficha fechada após gesto '+JSON.stringify({width,cad,delayed,point}),{cause:error});
      });
      await page.locator(cad?'#lp-cad-offer:not([hidden])':'#lp-local [data-layer="here-plot"]').waitFor({state:'attached'});
      await closeDialogs(page);
    }finally{
      release();
      await page.unroute(pattern,reply);
      if(touch){
        await touch.send('Emulation.setTouchEmulationEnabled',{enabled:false});
        await touch.send('Emulation.clearDeviceMetricsOverride');
        await touch.detach();
      }
      await page.setViewportSize(initial);
    }
  }
  await page.reload({waitUntil:'domcontentloaded'});
}

async function verifyOfferPosition({page,state}){
  const sample=fixtures.find(f=>f.municipio==='seixal');
  const parcel={...feature(sample),properties:{},id:'test-offer'};
  const pattern='**/collections/cadastro/items?*',crus='**/collections/crus/items?*';
  const original=page.viewportSize(),offer=page.locator('#lp-cad-offer');
  const run=async (viewport,holdCad,found)=>{
    await page.setViewportSize(viewport);
    await page.reload({waitUntil:'domcontentloaded'});
    state.fixture=sample;
    let release;
    const pending=new Promise(resolve=>{release=resolve;});
    const cadReply=async route=>{
      if(holdCad)await pending;
      await route.fulfill({headers:cors,json:collection(found?[parcel]:[])});
    };
    const crusReply=async route=>{if(!holdCad)await pending;await route.fallback();};
    await page.route(pattern,cadReply);
    await page.route(crus,crusReply);
    try{
      await page.locator('#aml-address').fill(sample.pt.slice().reverse().join(', '));
      await page.locator('#aml-address-search button').click();
      if(holdCad)await page.locator('#lp-nav').waitFor({timeout:4000});
      else await offer.waitFor({timeout:4000});
      release();
      await page.locator('#out .lp-context-check').filter({hasText:/Consulta das fontes configuradas concluída|Consulta parcial/}).waitFor({timeout:6000});
      await page.waitForFunction(()=>!document.querySelector('#lp-cad-offer').hasAttribute('aria-busy'));
      assert.equal(await offer.isVisible(),found);
      if(!found){
        // Desde 18/12 o resultado do ponto vem antes das camadas: é ele que tem de estar à vista.
        assert(await page.locator('#lp-point-quick').evaluate(e=>e.getBoundingClientRect().top>=0&&e.getBoundingClientRect().top<innerHeight));
        return;
      }
      assert.equal(await offer.count(),1);
      assert(await offer.evaluate(el=>{
        const local=el.nextElementSibling,title=local?.nextElementSibling,box=el.getBoundingClientRect();
        return local?.id==='lp-local'&&title?.textContent==='Localização e análise'&&box.bottom<=local.getBoundingClientRect().top&&
          box.top>=0&&box.bottom<=innerHeight&&box.left>=0&&box.right<=innerWidth&&el.scrollWidth<=el.clientWidth;
      }),'A confirmação deve estar visível acima da localização');
      await offer.getByText('Só o ponto').click();
      assert(await offer.isHidden());
      assert((await page.locator('#lp-pq-status').boundingBox()).y<viewport.height/2);
      await pq(page,'#lp-pq-cad').click();
      await offer.waitFor({timeout:4000});
      assert((await offer.boundingBox()).y>=0,'A pesquisa manual deve voltar a mostrar o cartão no topo');
    }finally{
      release();
      await page.unroute(pattern,cadReply);
      await page.unroute(crus,crusReply);
    }
  };
  try{
    await run(original,false,true);
    await run({width:390,height:844},true,true);
    await run({width:320,height:680},false,true);
    await run({width:390,height:844},true,false);
  }finally{await page.setViewportSize(original);await page.reload({waitUntil:'domcontentloaded'});}
}

// Os atributos e pontos são da CRUS. Os quadrados de teste simulam a geometria.
// A qualificação de 2026 vem da carta C2.1 vetorial do depósito 129/2026.
async function verifySetubalChanges({page,state,select}){
  const sample=fixtures.find(f=>f.municipio==='setubal'),previous=page.viewportSize();
  const quick=page.locator('#lp-point-quick');
  const data=[
    [202502,'Espaço Habitacional','Solo Urbano - Espaços Habitacionais a Consolidar — Tipo II',0.86835,[-8.8741703,38.5209029],/Habitacionais Consolidados — Tipo II/],
    [202528,'Espaço Habitacional','Solo Urbano - Espaços Habitacionais a Consolidar — Tipo II',3.00497,[-8.8658414,38.5169891],/Centrais Consolidados/],
    [202569,'Espaço Verde','Solo Urbano - Espaços Verdes de Recreio e Lazer',2.58543,[-8.8707249,38.5324418],/Centrais Consolidados/],
    [202460,'Espaço de Atividades Económicas','Solo Urbano - Espaços de Atividades Económicas - Espaços de Terciário a Consolidar',3.14663,[-8.8788075,38.5479466],/Habitacionais a Consolidar — Tipo II/]
  ];
  const stale=/Cartografia anterior|Classificação por conferir na carta|CRUS 2025|Mapa por atualizar|anterior à republicação/i;
  try{
    await page.setViewportSize({width:390,height:844});
    for(const [fid,categoria_2021,designacao_no_plano,area_ha,pt,current] of data){
      const f={...sample,pt,fid},zone=feature(f);
      Object.assign(zone.properties,{fid,dtcc:'1512',classe_2021:'Solo Urbano',categoria_2021,designacao_no_plano,area_ha,
        registo_ou_deposito:'03.15.12/PDM/03/2025/20',data_pub_origem:'2025-01-28T00:00:00'});
      state.testZones=[zone];
      await select(f);
      let value=await quick.innerText();
      assert.match(value,current,value.slice(0,440));
      assert.doesNotMatch(value,stale);
      assert.doesNotMatch(await page.locator('#out').innerText(),stale);
      if(fid===202460)assert.doesNotMatch(value,/Terciário/);
      if(fid!==202569)continue;
      // Mancha verde dividida: fora da parte alterada continua verde, junto ao limite pede a carta.
      const wide={...zone,geometry:{type:'Polygon',coordinates:[[[-8.8730,38.5310],[-8.8680,38.5310],[-8.8680,38.5340],[-8.8730,38.5340],[-8.8730,38.5310]]]}};
      state.testZones=[wide];
      await select({...f,pt:[-8.8695927,38.5323143]});
      value=await quick.innerText();
      assert.match(value,/Verdes de Recreio e Lazer/);assert.doesNotMatch(value,stale);
      await select({...f,pt:[-8.8700066,38.5324618]});
      assert.match(await quick.innerText(),/junto ao novo limite/);
      // Junto ao limite antigo da mancha, longe do novo limite: sem pedido de carta.
      await select({...f,pt:[-8.8711386,38.5326967]});
      assert.match(await quick.innerText(),/Centrais Consolidados/);
      // Perímetro sobre o limite: as duas qualificações de 2026, sem aviso de carta antiga.
      const land=page.locator('#aml-area-results .lp-decision');
      await page.reload({waitUntil:'domcontentloaded'});
      const parcel={type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[[-8.8700,38.5329],[-8.8696,38.5329],[-8.8696,38.5334],[-8.8700,38.5334],[-8.8700,38.5329]]]}};
      await page.locator('#lp-import-file').setInputFiles({name:'teste.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(parcel))});
      await land.waitFor();
      const classes=page.locator('#aml-area-results .lp-area-class');
      await classes.first().waitFor({state:'attached'});
      value=(await classes.allTextContents()).join(' | ');
      assert.match(value,/Centrais Consolidados/,value);assert.match(value,/Verdes de Recreio e Lazer/,value);
      assert.doesNotMatch(value,stale);
      await page.reload({waitUntil:'domcontentloaded'});
    }
    // Qualquer outra mancha da CRUS de 2025 foi conferida com a carta de 2026: sem aviso de versão.
    const plain=feature(sample);
    Object.assign(plain.properties,{dtcc:'1512',registo_ou_deposito:'03.15.12/PDM/03/2025/20',data_pub_origem:'2025-01-28T00:00:00'});
    state.testZones=[plain];
    await select(sample);
    assert.doesNotMatch(await quick.innerText(),stale);
  }finally{delete state.testZones;await closeDialogs(page);await page.setViewportSize(previous);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyLandSummary({page,state}){
  const sample=fixtures.find(f=>f.municipio==='setubal'),zone=feature(sample);
  const props=zone.properties,previous=page.viewportSize();
  const results=page.locator('#aml-area-results'),card=results.locator('.lp-decision');
  const analyse=async()=>{
    state.testZones=[zone];
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#lp-import-file').setInputFiles({name:'teste.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(zone))});
    await card.locator('.lp-area-split').waitFor();
    // Os blocos novos (potencial, condicionantes, reunião) chegam com a ficha gerada em silêncio.
    await page.waitForFunction(()=>document.querySelector('#aml-area-results .lp-decision')?.dataset.ecra==='1');
  };
  try{
    Object.assign(props,{classe_2021:'Solo Urbano',categoria_2021:'Espaço Habitacional',designacao_no_plano:'Solo Urbano - Espaços Habitacionais Consolidados — Tipo I',data_pub_origem:'2025-01-28'});
    await analyse();
    // Página do mapa: enquadramento até à subzona, potencial, condicionantes e reunião, sempre com a mesma informação da ficha.
    assert.match(await card.locator('.lp-frame').innerText(),/ENQUADRAMENTO NO PDM\s+Solo Urbano\s*›\s*Espaços Habitacionais Consolidados\s*›\s*Tipo I/i);
    assert.match(await card.locator('.lp-frame .lp-frame-ref a').first().getAttribute('href'),/^https:\/\//);
    assert.match(await card.locator('.lp-potential').innerText(),/POTENCIAL MÁXIMO PELA REGRA/i);
    assert.match(await card.locator('.lp-conds').innerText(),/CONDICIONANTES/i);
    assert.match(await card.locator('.lp-meet > summary').innerText(),/^Reunião na câmara: (sim|recomendada|não é preciso|por confirmar)/);
    assert.equal(await card.locator('.lp-land-actions button').innerText(),'Ver ficha completa e PDF');
    assert.equal(await page.locator('#lp-report-dialog').evaluate(d=>d.open),false);
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:844});
      const visible=await results.innerText();
      assert.equal(visible.match(/Espaços Habitacionais/g)?.length,1);
      assert.match(visible,/Setúbal[\s\S]*Tipo I[\s\S]*Área de construção por confirmar[\s\S]*carta da REN/);
      assert.doesNotMatch(visible,/Cálculo agregado|inventário da DGT|Regime de edificabilidade|Síntese de viabilidade/);
      const size=await card.evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,height:el.offsetHeight}));
      // 18/12: o quadro de respostas rápidas (cerca de 150 px) entrou no topo do cartão; em Setúbal a linha do incêndio rural «por confirmar» acrescenta outra.
      assert(size.scroll<=size.width+1&&size.height<(width<600?1090:960),JSON.stringify(size));
    }
    await page.locator('#aml-export').evaluate(b=>b.click());
    // Página da ficha: o cenário aparece já calculado ou diz porque não há simulação; nunca fica por preencher.
    await page.waitForFunction(()=>{const t=document.querySelector('#lp-sim')?.textContent||'';return /O seu cenário/.test(t)&&!/A preparar a simulação/.test(t);});
    assert.equal(await page.locator('#lp-report-advanced').count(),1);
    assert.equal(await page.locator('#lp-report-generate').innerText(),'Ver a ficha e descarregar o PDF');
    await page.locator('#lp-report-generate').click();
    const verdict=page.locator('#lp-preview-content .lp-r-verdict');await verdict.waitFor();
    assert.match(await verdict.innerText(),/Área de construção por confirmar[\s\S]*Confira o PDM e a carta da REN/);
    // Escolha de relatório: só interface. Qualquer botão continua para o PDF e o email escrito não fica guardado.
    await page.evaluate(()=>{localStorage.setItem('lp-escolha-relatorio','1');window.__printed=0;window.print=()=>{window.__printed++;};});
    await page.locator('#lp-preview-print').click();
    await page.locator('#lp-offer [data-offer="oferta"]').waitFor();
    assert.match(await page.locator('#lp-offer').innerText(),/10 €[\s\S]*Grátis[\s\S]*Continuar sem escolher/);
    await page.locator('#lp-offer-email').fill('ensaio@example.com');
    await page.locator('#lp-offer [data-offer="oferta"]').click();
    assert.equal(await page.evaluate(()=>window.__printed),1);
    assert.equal(await page.locator('#lp-offer-email').inputValue(),'');
    assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>/email|oferta/i.test(k))),false);
    await page.evaluate(()=>localStorage.setItem('lp-escolha-relatorio','0'));
    await closeDialogs(page);
    await card.locator('.lp-land-law>summary').click();
    assert.match(await card.innerText(),/Regime de edificabilidade/);
    await card.locator('.lp-coverage>summary').click();
    assert.match(await card.innerText(),/elementos lineares não disponíveis/);
    Object.assign(props,{classe_2021:'Solo Rústico',categoria_2021:'Espaço Agrícola',designacao_no_plano:'Espaço agrícola'});
    await analyse();
    assert.match(await card.innerText(),/Regime restritivo|Solo rústico · /);
    assert.equal(await card.locator('a[href*="A7-Compromissos"]').count(),0);
    Object.assign(props,{municipio:'Montijo',dtcc:'1507',classe_2021:'Solo Urbano',categoria_2021:'Espaço Verde',designacao_no_plano:'Espaço verde urbano'});
    await analyse();
    assert.match(await card.innerText(),/interdição de loteamento e de construção.*exceção/);
  }finally{delete state.testZones;await page.setViewportSize(previous);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyParcelLayers({page,select,state}){
  const sample=fixtures.find(f=>f.municipio==='setubal'),[x,y]=sample.pt;
  const parcel={...feature(sample),id:'parcel-layers',properties:{}};
  const pattern='**/collections/cadastro/items?*',reply=r=>r.fulfill({headers:cors,json:collection([parcel])});
  const fire='**/collections/srup_perigosidade_inc_rural/items?*';
  const other=feature({...sample,pt:[x+.00008,y]});
  const edge=r=>r.fulfill({headers:cors,json:collection([other])});
  const size=page.viewportSize();
  await page.route(pattern,reply);await page.route(fire,edge);
  try{
    state.renFeature=feature(sample);
    await page.reload({waitUntil:'domcontentloaded'});
    await select(sample);
    await page.locator('[data-layer="here-renv"]').click();
    assert.equal(await page.locator('[data-layer="here-firev"]').count(),0);
    await page.locator('#lp-cad-offer').getByText('Analisar terreno').click();
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    const summary=await page.locator('.lp-area-split').innerText();
    assert.match(summary,/REN: só as exceções|Incidências · [^\n]*\bREN\b/);
    assert.match(summary,/Incêndio rural/);
    assert.equal(await page.locator('.lp-land-hits .lp-hit-detail').count(),2);
    const layers=page.locator('#lp-local'),legend=page.locator('#lp-local-legend');
    assert.equal(await layers.getAttribute('aria-label'),'Camadas do terreno');
    assert.equal(await layers.locator('[data-layer="area-renv"]').getAttribute('aria-pressed'),'true');
    assert.equal(await layers.locator('[data-layer="area-firev"]').getAttribute('aria-pressed'),'false');
    assert.equal(await layers.locator('[data-layer="here-renv"]').count(),0);
    await layers.locator('[data-layer="area-firev"]').click();
    assert.match(await legend.innerText(),/Limite do terreno/);
    const outline=page.locator('#map .lp-parcel-edge');
    assert.equal(await outline.getAttribute('stroke'),'#163fc5');
    assert.equal(await outline.getAttribute('fill'),'none');
    assert.equal(await page.locator('#map .lp-parcel-halo').getAttribute('stroke'),'#fff');
    await page.locator('#lp-zone-toggle').click();
    assert.equal(await page.locator('#btZones').getAttribute('aria-pressed'),'false');
    assert(await outline.isVisible());
    await page.locator('#lp-zone-toggle').click();
    await page.setViewportSize({width:390,height:844});
    await page.locator('#lp-open-layers').click();
    // Desde 18/12 as camadas do terreno vêm depois do resultado: o botão leva o ecrã até elas.
    assert(await layers.evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=-1&&r.top<innerHeight;}));
    await layers.locator('[data-layer="area-firev"]').click();
    assert.equal(await layers.locator('[data-layer="area-firev"]').getAttribute('aria-pressed'),'false');
    await page.locator('#aml-clear').evaluate(el=>el.click());
    assert.equal(await outline.count(),0);
    assert.equal(await layers.locator('[data-layer="area-renv"]').count(),0);
    assert.equal(await layers.locator('[data-layer="here-renv"]').count(),1);
  }finally{delete state.renFeature;await page.setViewportSize(size);await page.unroute(pattern,reply);await page.unroute(fire,edge);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyStalledBody({page,select}){
  await page.reload({waitUntil:'domcontentloaded'});
  try{
    await page.evaluate(()=>{
      const request=window.fetch,delay=window.setTimeout;
      window.setTimeout=(fn,ms,...args)=>delay(fn,ms===25000?1250:ms,...args);
      let stalled=false;
      window.fetch=async (url,options)=>{
        if(stalled||!String(url).includes('/collections/cadastro/items?'))return request(url,options);
        stalled=true;
        // HTTP headers arrived but the response body never finishes.
        return new Response(new ReadableStream({start(stream){
          stream.enqueue(new TextEncoder().encode('{"type":'));
          options.signal.addEventListener('abort',()=>stream.error(options.signal.reason),{once:true});
        }}));
      };
    });
    await select(fixtures.find(f=>f.municipio==='seixal'));
    const notice=page.locator('#lp-pq-parcel-message');
    await notice.getByText(/cadastro.*tempo|tempo.*cadastro/i).waitFor({timeout:4000});
    await preview(page);
    assert.match(await page.locator('#lp-preview-content').innerText(),/cadastro.*tempo|tempo.*cadastro/i);
    await closeDialogs(page);
    await pq(page,'#lp-pq-cad').click();
    await notice.getByText(/não devolveu uma parcela/).waitFor();
    assert.doesNotMatch(await notice.innerText(),/tempo/i);
  }finally{await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}
async function verifyCadastre({page,select}){
  const sample=fixtures.find(f=>f.municipio==='seixal'),[x,y]=sample.pt;
  const offer=page.locator('#lp-cad-offer'),notice=page.locator('#lp-pq-parcel-message');
  const parcel={...feature(sample),properties:{areavalue:125},id:'test-1'};
  const pattern='**/collections/cadastro/items?*';
  let data=collection([parcel]),calls=0;
  const reply=route=>{calls++;return data===null?route.fulfill({status:503,headers:cors,body:"unavailable"}):route.fulfill({headers:cors,json:data});};
  await page.route(pattern,reply);
  const reload=async value=>{
    data=value;
    await page.reload({waitUntil:'domcontentloaded'});
    await select(sample);
  };
  try{
    await reload(collection([parcel]));
    await offer.waitFor();
    assert.equal(calls,1,'A confirmação CRUS não deve repetir o pedido ao cadastro');
    assert.match(await offer.innerText(),/Cadastro DGT · 125 m²/);
    assert.equal(await pq(page,'#lp-pq-area').inputValue(),area);
    await preview(page);
    assert.match(await page.locator('#lp-preview-content').innerText(),/Área indicada \(não delimitada\)/);
    assert.doesNotMatch(await page.locator('#lp-preview-content').innerText(),/contorno escolhido pelo utilizador/);
    await closeDialogs(page);
    await offer.getByText('Só o ponto').click();
    assert(await offer.isHidden());
    assert.equal(await pq(page,'#lp-pq-area').inputValue(),area);
    await pq(page,'#lp-pq-cad').click();
    await offer.waitFor();
    await pq(page,'#lp-pq-use').selectOption({label:'Comércio / serviços'});
    await offer.getByText('Analisar terreno').click();
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    assert(await offer.isHidden());
    assert.match(await page.locator('.lp-area-hero').innerText(),/área indicada pela DGT 125 m²/);
    assert.match(await page.locator('.lp-decision').innerText(),/diferença entre a área da DGT e a área medida/);
    await page.locator('#aml-export').evaluate(b=>b.click());
    assert.equal(await page.locator('#lp-report-use').inputValue(),'Comércio / serviços');
    assert.notEqual(await page.locator('#lp-report-area').inputValue(),'125');
    assert(await page.locator('#lp-cave-percent').isDisabled());
    await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor();
    assert.match(await page.locator('#lp-preview-content').innerText(),/Cadastro DGT · contorno escolhido pelo utilizador.*125 m²/);
    await closeDialogs(page);
    const dgt='a[href="https://snic.dgterritorio.gov.pt/visualizadorCadastro/"]';
    const previewGap=page.locator('#lp-preview-content .lp-gap '+dgt);
    await reload(null);
    await notice.filter({hasText:'consultar o cadastro agora'}).waitFor();
    assert.equal(await notice.locator(dgt).count(),1);
    await preview(page);
    assert.equal(await previewGap.count(),1);
    await closeDialogs(page);
    data=collection([parcel]);
    await pq(page,'#lp-pq-cad').click();await offer.waitFor();
    assert.equal(await notice.innerText(),'');
    await preview(page);assert.equal(await previewGap.count(),0);await closeDialogs(page);
    const edge=feature({...sample,pt:[x+.00005,y]});
    for(const [response,expected] of [
      [collection([edge]),/Limite ou sobreposição/],
      [collection([parcel,{...parcel,id:'test-2'}]),/Limite ou sobreposição/],
      [{...collection([parcel]),numberMatched:2},/Cadastro incompleto/],
      [collection([parcel,{id:'truncado',type:'Feature',geometry:{type:'Polygon',coordinates:[]}}]),/Cadastro incompleto/],
      [collection([{...parcel,id:null}]),/Cadastro incompleto/],
      [collection([{...parcel,id:' '}]),/Cadastro incompleto/],
      [collection([{...parcel,properties:{validfrom:'?'}}]),/Não foi possível validar/],
      [collection([{...parcel,properties:{validto:'2020-12-01'}}]),/Não foi possível validar/],
    ]){
      await reload(response);
      await notice.waitFor();assert.match(await notice.innerText(),expected);
      assert.equal(await notice.locator(dgt).count(),1);
      assert(await offer.isHidden());
    }
    await reload(collection([parcel]));
    await offer.waitFor();
    data=collection();
    await select(fixtures.find(f=>f.municipio==='moita'));
    assert(await offer.isHidden());
    assert.equal(await notice.locator(dgt).count(),0,'Sem pedido explícito uma consulta vazia não é uma falha');
    await pq(page,'#lp-pq-cad').click();
    await notice.filter({hasText:'não devolveu'}).waitFor();
    assert(await offer.isHidden());
    await preview(page);
    assert.equal(await previewGap.count(),1);
    assert.match(await page.locator('#lp-preview-content').innerText(),/não devolveu uma parcela/);
    await closeDialogs(page);
  }finally{
    await page.unroute(pattern,reply);
    await page.reload({waitUntil:'domcontentloaded'});
  }
}

async function verifyLayerContrast({page,select}){
  // Reprodução visual do Montijo com limites coincidentes simulados.
  const sample={...fixtures.find(f=>f.municipio==='montijo'),pt:[-8.964329,38.706115]};
  const paths=['**/collections/srup_aquiferos/items?*','**/collections/srup_perigosidade_inc_rural/items?*',
    '**/INFOEXTRA/SERVIDOES/MapServer/23/query?*'];
  const reply=route=>route.fulfill({headers:cors,json:collection([feature(sample)])});
  const legend=page.locator('#lp-local-legend'),base=page.locator('#lp-zone-toggle');
  const size=page.viewportSize();
  try{
    for(const path of paths)await page.route(path,reply);
    await select(sample);
    const colors=new Set(),strokes=new Set();
    for(const id of ['mcap','firev','agua']){
      const button=page.locator('[data-layer="here-'+id+'"]');
      await button.click();
      const line=button.locator('svg path'),color=await line.getAttribute('stroke');
      const dash=await line.getAttribute('stroke-dasharray');
      const row=legend.locator('.li').filter({hasText:await button.innerText()});
      const key=row.locator('path'),path=page.locator('.leaflet-overlay-pane path[stroke="'+color+'"]').first();
      assert.equal(await key.getAttribute('stroke'),color);
      assert.equal(await key.getAttribute('stroke-dasharray'),dash);
      assert.equal(await path.getAttribute('stroke-dasharray'),dash);
      assert(Number(await path.getAttribute('fill-opacity'))<.1);
      colors.add(color);strokes.add(dash);
    }
    assert.equal(colors.size,3);assert.equal(strokes.size,3);
    const stack=await page.locator('.leaflet-overlay-pane path[stroke]').evaluateAll(paths=>
      paths.map(p=>p.getAttribute('stroke')));
    const [dots,dashes,solid]=colors;
    assert(stack.indexOf(solid)<stack.indexOf(dashes));
    assert(stack.indexOf(dashes)<stack.lastIndexOf('#fff'));
    assert(stack.lastIndexOf('#fff')<stack.indexOf(dots),'Os pontos têm de ficar acima da orla branca');
    await base.click();
    assert(await legend.isVisible());assert(await page.locator('#zone-key').isHidden());
    await base.click();
    await page.locator('[data-layer="here-firev"]').click();
    assert.equal(await legend.locator('.li').count(),2);
    assert.doesNotMatch(await legend.innerText(),/incêndio/);
    await page.setViewportSize({width:320,height:740});
    await page.getByRole('button',{name:'Mapa',exact:true}).first().click();
    await legend.waitFor({state:'hidden'});
    await page.locator('#legend summary').click();
    assert(await legend.isVisible());
    assert.equal(await legend.locator('.li').count(),2);
  }finally{
    await page.setViewportSize(size);
    for(const path of paths)await page.unroute(path,reply);
  }
}

async function verifyAdjacentLots({page,state}){
  const sample=fixtures.find(f=>f.municipio==='palmela');
  const op={...feature(sample),properties:{objectid:1099,nprocesso:'L-4/84',numalvara:'209',alteracoes:'4',sitproc:'Emissão de Alvará'}};
  const refused={...feature(sample),properties:{objectid:1098,nprocesso:'L-11/83',sitproc:'Desfavorável/Indeferido'}};
  function block(n){
    const f=feature(sample);
    f.properties={objectid:7217+n-65,n_processo:'L-004/84',id_lote:'L-004/84_'+n,n_lote:String(n),area_lote:0,a_brt_cons:0,n_pisos_ab:0,n_fogos:0};
    const ring=f.geometry.coordinates[0];
    const l=ring[0][0],r=ring[1][0];
    for(const a of ring)a[0]=n===64?(a[0]===r?l:l-(r-l)):n===66?(a[0]===l?r:r+(r-l)):a[0];
    return f;
  }
  const lots=[64,65,66].map(block);
  const parcel=lots[1];
  const analyse=async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#lp-import-file').setInputFiles({name:'lote.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify({type:'Feature',properties:{},geometry:parcel.geometry}))});
    await page.locator('.lp-area-split').waitFor({timeout:8000});
  };
  try{
    state.testZones=[feature(sample)];state.lotLayers={0:[refused,op],3:lots};
    await analyse();
    const card=page.locator('.lp-decision');
    assert.match(await card.innerText(),/Alvará 209 · lote 65/);
    assert.match(await card.innerText(),/576 m² de construção · 3 pisos · 6 fogos/);
    assert.match(await card.innerText(),/medidos, 192 m² no alvará/);
    const hits=card.locator('.lp-land-hits');
    assert.doesNotMatch(await hits.textContent(),/Lote 64|Lote 66/);
    await page.click('#lp-open-pdf');
    assert(await page.locator('#lp-caves').isHidden());
    await page.locator('#lp-report-area').fill('192');
    await page.click('#lp-report-generate');
    const pdf=page.locator('#lp-preview-content');
    await pdf.waitFor();
    assert.match(await pdf.innerText(),/Alvará 209 · lote 65/);
    assert.match(await pdf.innerText(),/medidos, 192 m² no alvará/);
    assert.doesNotMatch(await pdf.innerText(),/Lote 64|Lote 66|m² por cave/);
    await closeDialogs(page);
    state.lotLayers[0]=[refused,{...op,geometry:lots[0].geometry}];
    await analyse();
    assert.equal(await card.locator('.lp-lot-document').count(),0);
    state.lotLayers[0]=[refused,op];
    state.lotLayers[3]=[{...parcel,properties:{...parcel.properties,id_lote:'L-004/84_66'}}];
    await analyse();
    assert.equal(await card.locator('.lp-lot-document').count(),0);
    // Sobreposição residual com o vizinho (até 0,01 m²), como no serviço real de Palmela: continua a ser um só lote.
    const sliver=structuredClone(lots[0]);
    for(const a of sliver.geometry.coordinates[0])a[0]+=.00000001;
    state.lotLayers[3]=[sliver,parcel];
    await analyse();
    assert.equal(await card.locator('.lp-lot-document').count(),1);
    assert.doesNotMatch(await card.innerText(),/O limite cruza vários lotes no mapa/);
    const overlap=structuredClone(lots[0]);
    for(const a of overlap.geometry.coordinates[0])a[0]+=.000002;
    state.lotLayers[3]=[overlap,parcel];
    await analyse();
    assert.equal(await card.locator('.lp-lot-document').count(),0);
    assert.match(await card.innerText(),/O limite cruza vários lotes no mapa/);
    assert.doesNotMatch(await hits.locator('.lp-hit-preview').allTextContents().then(x=>x.join(' ')),/Lote 64|Lote 65/);
  }finally{delete state.testZones;state.lotLayers=null;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyPreviewUpdate({page,state},fail=false){
  const sample=fixtures.find(f=>f.municipio==='loures');
  const service='**/PDM_Condicionantes_2025_WMS/MapServer/515/query?*';
  let release;
  const wait=new Promise(resolve=>release=resolve);
  const reply=async r=>{
    await wait;
    if(fail)return r.fulfill({status:503,headers:cors,body:''});
    await r.fulfill({headers:cors,json:collection([{...feature(sample),properties:{OBJECTID:1,Inclusa:' I01',Publ_DR:'Aviso 18051/2024/2'}}])});
  };
  const old=page.viewportSize();
  const crus='**/collections/crus/items?*';
  let locate;
  const gate=new Promise(resolve=>locate=resolve);
  const defer=async route=>{await gate;await route.fallback();};
  try{
    if(!fail)await page.route(crus,defer);
    if(!fail)await page.setViewportSize({width:390,height:844});
    await page.route(service,reply);
    await page.reload({waitUntil:'domcontentloaded'});
    Object.assign(state,{fixture:sample,failRen:false,crusRequests:0,renFailures:0});
    const start=page.waitForRequest(service,{timeout:6500});
    await page.locator('#aml-search').evaluate((form,pt)=>{
      form.querySelector('#aml-coord').value=pt[1]+', '+pt[0];
      form.requestSubmit();
    },sample.pt);
    if(!fail){
      await page.locator('#lp-point-quick').waitFor();
      for(const id of ['lp-open-pdf','aml-export','lp-pq-pdf'])assert(await page.locator('#'+id).isDisabled(),id);
      locate();
    }
    await page.locator('#lp-pq-zone').getByText(/Loures/).first().waitFor({state:'attached'});
    await start;
    assert.match(await page.locator("#lp-pq-status").textContent(),/A consultar fontes · \d+\/\d+/);
    await page.locator(fail?'#lp-pq-pdf':'#lp-open-pdf').click();
    await page.locator('#lp-report-area').fill('1245');
    await page.locator('#lp-report-generate').click();
    const modal=page.locator('#lp-report-preview'),report=page.locator('#lp-preview-content');
    await modal.getByRole('button',{name:'Imprimir ficha parcial'}).waitFor();
    assert.match(await page.locator('#lp-preview-state').innerText(),/consulta em curso/i);
    assert.doesNotMatch(await report.innerText(),/Ficha gerada antes do fim da consulta/);
    assert.match(await page.locator('#aml-print').textContent(),/Ficha gerada antes do fim da consulta/);
    assert.doesNotMatch(await report.innerText(),/I01/);
    release();
    const update=modal.getByRole('button',{name:'Atualizar ficha'});
    await update.waitFor();
    assert(await modal.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await update.click();
    await modal.getByRole('button',{name:'Imprimir / guardar PDF'}).waitFor();
    assert.equal(await page.locator('#lp-report-area').inputValue(),'1245');
    assert.doesNotMatch(await report.innerText(),/Ficha gerada antes do fim da consulta/);
    assert.doesNotMatch(await page.locator('#aml-print').textContent(),/Ficha gerada antes do fim da consulta/);
    if(fail){
      assert.match(await report.innerText(),/Loures · Não foi possível consultar agora/);
      assert.doesNotMatch(await report.innerText(),/I01|Casal dos Reis/);
    }else{
      assert.match(await report.innerText(),/I01/);
      assert.equal(await report.locator('a[href*="PDF20230123154622343"]').count(),1);
      assert.equal(await report.locator('a[href$="1107_PLANTA_TEMA_7t7oqati.zip"]').count(),1);
      assert.match(await report.innerText(),/I01 · inclusão por relocalização da linha de água \(6 279,32 m²/);
      assert.doesNotMatch(await report.innerText(),/E141 · exclusão|71293/);
    }
    assert.equal(await page.locator('#lp-preview-state').isVisible(),false);
  }finally{locate();release();await page.unroute(crus,defer);await closeDialogs(page);await page.unroute(service,reply);await page.setViewportSize(old);}
}

async function verifyLouresRen({page,select,state}){
  const sample=fixtures.find(f=>f.municipio==='loures');
  const zone=feature(sample),find=page.locator('#lp-pq-findings');
  const services='**/PDM_Condicionantes_2025_WMS/MapServer/*/query?*';
  const mock={
    504:{OBJECTID:509,Exclusao:'C59a',Publ_DR:'Portaria 49/2016; Aviso 30872/2025/2'},
    515:{OBJECTID:1,Inclusa:' I01',Publ_DR:'Aviso 18051/2024/2'},
    516:{OBJECTID:6,Reintegrac:'R06',Publ_DR:'Aviso 30872/2025/2'}
  };
  let mode='all';
  const reply=async r=>{
    const id=Number(new URL(r.request().url()).pathname.split('/').at(-2));
    if(!mock[id])return r.fallback();
    if(mode==='failed'&&id===515)return r.fulfill({status:503,headers:cors,body:''});
    const rows=mode==='all'||id===504?[{...zone,properties:mock[id]}]:[];
    return r.fulfill({headers:cors,json:collection(rows)});
  };
  const upload=async(geometry=zone.geometry)=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#lp-import-file').setInputFiles({name:'teste.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify({...zone,geometry,properties:{note:'NAO_EXPORTAR'}}))});
    await page.locator('.lp-area-split').waitFor();
  };
  try{
    await page.route(services,reply);
    await select(sample);
    const changes=await find.innerText();
    for(const pattern of [/Exclusão C59a/,/Inclusão I01/,/Reintegração R06/])assert.match(changes,pattern);
    assert.equal(await page.locator('#lp-conditions').getByText(/exclusão municipal/).count(),0);
    assert.match(await page.locator('#lp-context-ren').innerText(),/C59a/);
    assert.equal(await find.locator('a[href*="49-2016-73934159"]').count(),1);
    assert.equal(await find.locator('a[href*="18051-2024-884941462"]').count(),1);
    assert.equal(await find.locator('a[href*="30872-2025-989596130"]').count(),1);
    assert.equal(await find.locator('a[href*="PDF20230123154622343"]').count(),1);
    assert.equal(await find.getByText('Guardar limite para o SNIT').count(),0);
    assert.equal(await find.getByText(/KML para a CCDR/).count(),0);
    await page.click('#lp-pq-pdf');
    await page.click('#lp-report-generate');
    const pdf=page.locator('#lp-preview-content');
    await pdf.waitFor();
    assert.match(await pdf.innerText(),/REN · inclusão municipal[\s\S]*I01/);
    assert.match(await pdf.innerText(),/REN · reintegração municipal[\s\S]*R06/);
    assert.match(await pdf.innerText(),/Enquadramento e procedimentos a acompanhar[\s\S]*REN · exclusão municipal[\s\S]*C59a/);
    assert.doesNotMatch(await pdf.innerText(),/Cenário base pelo índice global/);
    await closeDialogs(page);
    state.testZones=[zone];
    mode='exclusion';await upload();
    const card=page.locator('.lp-decision');
    assert.match(await card.innerText(),/Exclusão C59a/);
    assert.doesNotMatch(await card.textContent(),/Área com sobreposições cartográficas/);
    assert.equal(await card.locator('a[href*="PDF20230123154622343"]').count(),0);
    assert.equal(await card.getByText(/Casal dos Reis/).count(),0);
    await card.locator('.lp-coverage>summary').click();
    await card.getByText('Confirmar a carta da REN',{exact:true}).click();
    const [download]=await Promise.all([page.waitForEvent('download'),card.getByText('Guardar limite para o SNIT').click()]);
    const file=JSON.parse((await import('node:fs')).readFileSync(await download.path(),'utf8'));
    assert.equal(file.features.length,1);
    assert.deepEqual(file.features[0].properties,{});
    assert.deepEqual(file.features[0].geometry,zone.geometry);
    const [kml]=await Promise.all([page.waitForEvent('download'),card.getByText(/KML para a CCDR/).click()]);
    assert.equal(kml.suggestedFilename(),'limite-terreno.kml');
    const xml=(await import('node:fs')).readFileSync(await kml.path(),'utf8');
    assert.doesNotMatch(xml,/NAO_EXPORTAR|ExtendedData|NetworkLink/);
    const rings=await page.evaluate(raw=>Array.from(new DOMParser().parseFromString(raw,'application/xml')
      .getElementsByTagNameNS('http://www.opengis.net/kml/2.2','coordinates'),node=>node.textContent.split(' ').map(p=>p.split(',').map(Number))),xml);
    assert.deepEqual(rings,await page.evaluate(g=>window.turf.rewind(g).coordinates,zone.geometry));
    mock[504]={OBJECTID:127,Exclusao:'E141',Publ_DR:'Aviso n.º 18051/2024/2'};
    await upload();
    assert.equal(await card.locator('a[href*="PDF20230123154622343"]').count(),1);
    await page.locator('#aml-export').evaluate(b=>b.click());
    await page.locator('#lp-report-generate').click();
    await pdf.waitFor();
    assert.equal(await pdf.locator('a[href*="PDF20230123154622343"]').count(),1);
    assert.match(await pdf.innerText(),/pagamento prévio/);
    assert.match(await pdf.innerText(),/E141 · exclusão para atividades económicas/);
    assert.doesNotMatch(await pdf.innerText(),/I01 · inclusão por relocalização/);
    await closeDialogs(page);
    mock[504].Publ_DR='Aviso 30872/2025/2';
    mode='failed';await upload();
    assert.match(await card.innerText(),/Loures · Não foi possível consultar agora/);
    assert.doesNotMatch(await card.innerText(),/Simular parâmetros/);
    const [x,y]=sample.pt;
    const square=(dx,r)=>zone.geometry.coordinates[0].map(([a,b])=>[x+dx+(a-x)*r,y+(b-y)*r]);
    const multi={type:'MultiPolygon',coordinates:[[square(-0.000025,0.4),square(-0.000025,0.15)],[square(0.000025,0.4)]]};
    mode='exclusion';await upload(multi);
    await card.locator('.lp-coverage>summary').click();
    await card.getByText('Confirmar a carta da REN',{exact:true}).click();
    const [parts]=await Promise.all([page.waitForEvent('download'),card.getByText(/KML para a CCDR/).click()]);
    const bytes=await fs.readFile(await parts.path());
    assert.match(bytes.toString(),/<MultiGeometry>.*<innerBoundaryIs>/);
    await page.locator('#lp-import-file').setInputFiles({name:'limite.kml',mimeType:'application/vnd.google-earth.kml+xml',buffer:bytes});
    await card.locator('.lp-coverage>summary').click();
    await card.getByText('Confirmar a carta da REN',{exact:true}).click();
    const [back]=await Promise.all([page.waitForEvent('download'),card.getByText('Guardar limite para o SNIT').click()]);
    assert.deepEqual(JSON.parse(await fs.readFile(await back.path(),'utf8')).features[0].geometry,
      await page.evaluate(g=>window.turf.rewind(g),multi));
  }finally{delete state.testZones;await page.unroute(services,reply);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyPermit079({page,state,select}){
  // Contorno e ponto interior do SIG. Envolvente e sobreposição simuladas.
  const sample={...fixtures.find(f=>f.municipio==='palmela'),pt:[-8.882767735056092,38.57359561790163]};
  const lot={type:'Feature',geometry:{"type":"Polygon","coordinates":[[[-8.882856522187426,38.57350431532191],[-8.882695379940515,38.57351617801229],[-8.882627428567755,38.57352118033829],[-8.882642534331435,38.573563588980505],[-8.882646674938568,38.57357478222641],[-8.882647616742101,38.57357795610356],[-8.88269230349929,38.57370191425985],[-8.882909214692088,38.57365315421572],[-8.882867339948417,38.573534367776084],[-8.882856522187426,38.57350431532191]]]},
    properties:{objectid:2921,n_lote:'11',n_processo:'L-3/80',id_lote:'L-3/80_11',area_lote:0,a_brt_cons:0,n_fogos:0,n_pisos_ab:0,n_pisos_ac:0,n_estacion:0}};
  const data=JSON.parse(await fs.readFile(path.join(root,'data/palmela-loteamentos-sig.json'),'utf8'));
  const parent={...lot,properties:data.records.find(r=>r.numalvara==='079')};
  const report=page.locator('#lp-preview-content');
  const verify=async scope=>{
    const ref=scope.locator('.lp-079');
    assert.equal(await ref.count(),1);
    assert.match(await ref.innerText(),/396,00 m².*1 fogo[\s\S]*150 m²[\s\S]*23 m²[\s\S]*T4[\s\S]*T3[\s\S]*90 m²/);
    for(const part of ['079_alt1.pdf','079_adt1.pdf','ps_L-3_80_alt1.pdf','ps_L-3_80_adt3.pdf'])
      assert.equal(await ref.locator('a[href*="'+part+'"]').count(),1,part);
  };
  try{
    state.testZones=[{...feature(sample),geometry:lot.geometry}];
    state.lotLayers={0:[parent],3:[lot]};
    await select(sample);
    await verify(page.locator('#lp-point-quick'));
    const input=pq(page,'#lp-pq-area'),box=page.locator('#lp-point-quick .lp-079');
    assert.match(await box.innerText(),/1\s?000 m² indicados/);
    await input.fill('396');
    assert.doesNotMatch(await box.innerText(),/difere da planta/);
    await input.fill(area);
    await preview(page);
    await verify(report);
    assert.match(await report.locator('.lp-079').innerText(),/1\s?000 m² indicados/);
    assert.equal(await report.locator('a[href$="ps_L-3_80_adt3.pdf"]').count(),1);
    assert.doesNotMatch(await report.innerText(),/Lote 7 ·|Lote 15 ·|Cenário base pelo índice global/);
    await closeDialogs(page);
    await page.locator('#lp-analyse-lot').click();
    await page.locator('.lp-area-split').waitFor();
    await verify(page.locator('#aml-area-results'));
    assert.match(await page.locator('#aml-area-results .lp-079').innerText(),/374,15 m² medidos no mapa/);
    state.lotLayers[0].push({...lot,properties:{objectid:9,nprocesso:'L-27/01',numalvara:'273',sitproc:'Emissão de Alvará'}});
    await page.reload({waitUntil:'domcontentloaded'});
    await select(sample);
    await preview(page);
    for(const scope of [page.locator('#lp-point-quick'),report]){
      assert.equal(await scope.locator('.lp-079').count(),0);
      assert.match(await scope.innerText(),/processo L-27\/01[\s\S]*300 m²/);
    }
  }finally{state.lotLayers=null;delete state.testZones;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyPalmelaFiles({page,select,state}){
  // Identificadores municipais reais. Ponto, lote e perímetro da operação simulados.
  const sample=fixtures.find(f=>f.municipio==='palmela');
  const data=JSON.parse(await fs.readFile(path.join(root,'data/palmela-loteamentos-sig.json'),'utf8'));
  const report=page.locator('#lp-preview-content');
  try{
    for(const id of ['088','218','268']){
      const p=data.records.find(r=>r.numalvara===id);
      state.lotLayers={0:[{...feature(sample),properties:p}],3:[{...feature(sample),properties:{objectid:901,n_processo:p.nprocesso,n_lote:'3'}}]};
      await select(sample);
      const direct=id==='268'?'268_alt2.pdf#page=2':id+'.pdf#page=1';
      assert(await page.locator('#lp-planning a[href$="alvara_'+direct+'"]').count());
      await preview(page);
      assert.equal(await report.locator('a[href$="alvara_'+direct+'"]').count(),1);
      const text=await report.innerText();
      if(id!=='268')assert.equal(await report.locator('a[href$="alvara_'+id+'.htm"]').count(),0);
      else assert.match(text,/Aditamento à mesma alteração/);
      assert.doesNotMatch(text,/o índice lista duas alterações|Peça o título correto|o protocolo aponta para o ficheiro/);
      assert.equal(await report.locator('a[href$="alvara_218_protocolo.pdf#page=2"]').count(),Number(id==='218'));
      assert.equal(text.includes('mapas de quantidades e orçamentos'),id==='218');
      await closeDialogs(page);
    }
  }finally{state.lotLayers=null;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyPalmelaEstate({page,state,select}){
 const sample=fixtures.find(f=>f.municipio==='palmela');
 const op={...feature(sample),properties:{objectid:1099,nprocesso:'L-4/84',numalvara:'209',alteracoes:'4',sitproc:'Emissão de Alvará',numlotes:2,plantasintesepdf:'https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/pdf/ps_L-4_84_alt4.pdf'}};
 const refused={...feature(sample),properties:{objectid:1098,nprocesso:'L-11/83',sitproc:'Desfavorável/Indeferido'}};
 const lot=(n,dx)=>({...feature({...sample,pt:[sample.pt[0]+dx,sample.pt[1]]}),properties:{objectid:7152+n,n_lote:String(n),n_processo:'L-004/84',id_lote:'L-004/84_'+n}});
 const route='**/GestaoUrbanistica/MapServer/3/query?where=n_processo*';
 const control=page.locator('.lp-estate button');
 let calls=0;
 try{
   await page.route(route,r=>{
     assert.equal(new URL(r.request().url()).searchParams.get('where'),"n_processo='L-004/84'");
     calls++;
     return r.fulfill({headers:cors,json:collection([lot(65,-.00015),lot(66,.00015)])});
   });
   state.lotLayers={0:[refused,op],3:[]};
   await select(sample);
   await page.locator('.lp-estate button[aria-pressed="true"]').waitFor({state:'attached'});
   assert.match(await control.innerText(),/209 · 2 no mapa/);
   assert.equal(await page.locator('.lp-estate a').count(),2);
   assert.equal(await page.locator('.lp-lot-number.is-active').count(),0);
   assert.equal(await page.locator('#lp-lot-number').inputValue(),'');
   await control.click();
   assert.equal(await page.locator('.lp-lot-number').count(),0);
   await control.click();
   assert.equal(calls,1);
   state.lotLayers[0]=[refused];
   await select({...sample,pt:[sample.pt[0]+.00002,sample.pt[1]]});
   assert.equal(await control.count(),0);
   assert.equal(await page.locator('.lp-lot-number').count(),0);
 }finally{state.lotLayers=null;await page.unroute(route);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyPermit209({page,select,state}){
  const sample=fixtures.find(f=>f.municipio==='palmela');
  const op={...feature(sample),properties:{objectid:1099,nprocesso:'L-4/84',numalvara:'209',alteracoes:'4',sitproc:'Emissão de Alvará'}};
  const refused={...feature(sample),properties:{objectid:1098,nprocesso:'L-11/83',sitproc:'Desfavorável/Indeferido'}};
  const number=page.locator('#lp-lot-number'),capacity=page.locator('#lp-pq-capacity');
  try{
    await page.reload({waitUntil:'domcontentloaded'});
    state.lotLayers={0:[op,refused],3:[]};
    await select(sample);
    await pq(page,'#lp-pq-area').fill('196');
    await number.fill('65');
    assert(await page.locator('#lp-analyse-lot').isHidden());
    assert.match(await capacity.innerText(),/192 m² de lote · 576 m² de construção · 3 pisos · 6 fogos/);
    assert.match(await capacity.innerText(),/196 m² indicados/);
    await page.locator('#lp-pq-pdf').click();
    assert(await page.locator('#lp-caves').isHidden());
    assert(await page.locator('#lp-cave-percent').isDisabled());
    assert(await page.locator('#lp-copy-floor').isHidden());
    const dwell=page.locator('#lp-report-dwellings');
    await dwell.evaluate(el=>el.closest('details').open=true);
    await dwell.fill('7');
    assert.match(await page.locator('#lp-lot-document').innerText(),/mais de 6 fogos/);
    await page.locator('#lp-report-generate').click();
    const pdf=page.locator('#lp-preview-content');
    await pdf.waitFor();
    assert.equal(await pdf.locator('.lp-cave-print').count(),0);
    assert.match(await pdf.innerText(),/Sem cave indicada na planta/);
    assert.match(await pdf.innerText(),/mais de 6 fogos/);
    assert.doesNotMatch(await pdf.innerText(),/2 caves|m² por cave/);
    await closeDialogs(page);
    await number.fill('66');
    assert.match(await capacity.innerText(),/4 fogos.*terciário.*6 fogos/);
    const copies='a[href*="procedure_id=T0JQI0UjRk5DIzI"]';
    assert.equal(await capacity.locator(copies).count(),1);
    assert.doesNotMatch(await capacity.innerText(),/3 pisos · 6 fogos/);
    await page.locator('#lp-pq-pdf').click();
    await page.locator('#lp-report-generate').click();
    await pdf.waitFor();
    assert.match(await pdf.innerText(),/4 fogos.*terciário.*6 fogos/);
    assert.match(await pdf.innerText(),/duas plantas municipais indicam 6 fogos/);
    assert.equal(await pdf.locator(copies).count(),1);
    const lotSources=pdf.locator('.lp-lot-document');
    assert.equal(await lotSources.locator('a[href*="loteamento_alvara_planta/ps_L-4_84_alt4.pdf"]').count(),1);
    assert.equal(await lotSources.locator('a[href*="loteamentos/pdf/ps_L-4_84_alt4.pdf"]').count(),1);
    assert.match(await pdf.innerText(),/Confirme o programa aprovado do lote antes de calcular o estacionamento/);
    assert.doesNotMatch(await pdf.innerText(),/mais de null|mais de 6 fogos|3 pisos · 6 fogos/);
    await closeDialogs(page);
    await number.fill('64');
    assert.match(await capacity.innerText(),/Alvará 209 · lote 64/);
    assert.equal(await capacity.locator(copies).count(),0);
    assert.match(await capacity.innerText(),/3 pisos · 6 fogos/);
    for(const n of [54,55,56,57,58,59,60,61,62,63,67,68,69]){
      await number.fill(String(n));
      assert.match(await capacity.innerText(),new RegExp("Alvará 209 · lote "+n+" · Habitação coletiva"));
      assert.match(await capacity.innerText(),/3 pisos · 6 fogos/);
      const pageNo=n<=55?7:n<=65?8:9;
      assert.equal(await capacity.locator('a[href$="alvara_209.pdf#page='+pageNo+'"]').count(),1);
    }
    await number.fill('70');
    assert.match(await capacity.innerText(),/240 m² de lote · 720 m² de construção · 3 pisos · 6 fogos[\s\S]*264 m²[\s\S]*70-A/);
    await number.fill('23');
    assert.match(await capacity.innerText(),/352 m² de lote · 3 pisos \+ cave · 6 fogos[\s\S]*eliminou os 14[\s\S]*30 m² a comércio[\s\S]*322 m² a habitação/);
    assert.equal(await capacity.locator('a[href$="alvara_209_alt2.pdf#page=1"]').count(),1);
    await page.locator('#lp-pq-pdf').click();
    assert(await page.locator('#lp-caves').isHidden());
    await page.locator('#lp-report-generate').click();
    await pdf.waitFor();
    assert.match(await pdf.innerText(),/lote 23[\s\S]*576 m² de STP/);
    assert.doesNotMatch(await pdf.innerText(),/sem ligação ao título|Sem cave indicada|lote 66|null m²|928 m²|898 m²/);
    await closeDialogs(page);
    for(const [n,units,places] of [[41,9,8],[42,6,5],[43,12,9],[44,6],[45,10,9],[46,6,5],[47,6],[48,10],[49,6],[50,10],[51,6],[52,10],[53,6]]){
      await number.fill(String(n));
      const row=await capacity.locator('.lp-lot-document').innerText();
      assert(row.includes('lote '+n+' · Habitação coletiva')&&row.includes('· '+units+' fogos'));
      if(places)assert(row.includes(places+' lugares de estacionamento em cave'));
      if(n===44)assert.match(row,/Cave para arrecadações/);
      if(n===48||n===52)assert.match(row,/eliminou os 120 m² de terciário.*1 224 m²/);
      if(n===50)assert.doesNotMatch(row,/terciário|90 m²/);
    }
    await number.fill('45');
    await page.locator('#lp-pq-pdf').click();
    assert(await page.locator('#lp-caves').isHidden());
    await page.locator('#lp-report-generate').click();
    await pdf.waitFor();
    assert.match(await pdf.innerText(),/3 pisos \+ cave · 10 fogos[\s\S]*9 lugares de estacionamento em cave/);
    assert.doesNotMatch(await pdf.innerText(),/Sem cave indicada|m² por cave/);
    await closeDialogs(page);
    for(const outside of ['40','50-A','59A','69-A','70-A']){
      await number.fill(outside);
      assert.equal(await capacity.locator('.lp-lot-document').count(),0);
    }
    state.lotLayers={0:[{...op,properties:{...op.properties,alteracoes:'5'}}],3:[]};
    await select(sample);
    await number.fill('65');
    assert.equal(await capacity.locator('.lp-lot-document').count(),0);
    const index='https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/alvara_252.htm';
    state.lotLayers={0:[{...op,properties:{nprocesso:'L-23/97',numalvara:'252',docalvara:index,alteracoes:'3'}}],3:[]};
    await select(sample);
    const warning=/Alvará 252 · falta confirmar a 2.ª alteração/;
    assert.match(await page.locator('#lp-pq-findings').innerText(),warning);
    assert.equal(await page.locator('#lp-pq-findings .lp-gap a[href="'+index+'"]').count(),1);
    await page.locator('#lp-pq-pdf').click();
    await page.locator('#lp-report-generate').click();
    await pdf.waitFor();
    assert.match(await pdf.innerText(),warning);
    assert.equal(await pdf.locator(copies).count(),1);
    assert.match(await pdf.locator('a[href="'+index+'"]').first().innerText(),/Consultar título e alterações/i);
    assert.doesNotMatch(await pdf.innerText(),/duas plantas municipais indicam 6 fogos/);
    await closeDialogs(page);
    const adjacent=structuredClone(state.lotLayers[0][0]);
    const east=adjacent.geometry.coordinates[0][1][0];
    adjacent.geometry.coordinates[0]=adjacent.geometry.coordinates[0].map(([x,y])=>[east+(east-x),y]);
    const noTitle={...op,properties:{objectid:1250,nprocesso:'L-33/87',numalvara:'173',sitproc:'Emissão de Alvará',docalvara:index.replace('252','')}};
    const unknown={...op,properties:{nprocesso:'L-24/82',numalvara:' ',sitproc:'Informação não disponível'}};
    state.lotLayers={0:[noTitle,unknown,unknown,refused],3:[]};
    await select(sample);
    const checkMissing=async scope=>{
      const gaps=scope.locator('.lp-gaps');
      const text=await gaps.innerText();
      assert.match(text,/Alvará 173 · identificado no mapa municipal, sem ligação ao título/);
      assert.equal(text.match(/L-24\/82/g)?.length,1);
      assert.doesNotMatch(text,/L-11\/83|Alvará 252|não foi possível consultar agora/i);
      assert.equal(await gaps.locator('a[href$="/gestao-urbanistica"]').count(),1);
      assert.equal(await scope.locator('a[href$="/alvara_.htm"]').count(),0);
    };
    await checkMissing(page.locator('#lp-point-quick'));
    await preview(page);
    await checkMissing(pdf);
    await closeDialogs(page);
    state.lotLayers[0].push(adjacent); // O 252 só toca na aresta do perímetro.
    await page.locator('#lp-import-file').setInputFiles({name:'lacuna.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(sample)))});
    await page.locator('.lp-area-split').waitFor();
    await checkMissing(page.locator('#aml-area-results'));
    await page.locator('#aml-export').evaluate(b=>b.click());
    await page.locator('#lp-report-generate').click();
    await pdf.waitFor();
    await checkMissing(pdf);
    await closeDialogs(page);
    state.lotLayers={0:[],3:[]};
    await select(sample);
    assert.doesNotMatch(await page.locator('#lp-point-quick').innerText(),/sem ligação ao título|L-24\/82|Alvará 252/);
  }finally{state.lotLayers=null;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyLotContour({page,state,select}){
  const sample=fixtures.find(f=>f.municipio==='palmela');
  const op={...feature(sample),properties:{objectid:1099,nprocesso:'L-4/84',numalvara:'209',alteracoes:'4',sitproc:'Emissão de Alvará'}};
  const refused={...feature(sample),properties:{objectid:1098,nprocesso:'L-11/83',sitproc:'Desfavorável/Indeferido'}};
  const lot=n=>({...feature(sample),properties:{objectid:7217+n-65,n_processo:'L-004/84',id_lote:'L-004/84_'+n,n_lote:String(n)}});
  const analyse=page.locator('#lp-analyse-lot'),number=page.locator('#lp-lot-number');
  const card=page.locator('.lp-decision'),pdf=page.locator('#lp-preview-content');
  try{
    state.testZones=[feature(sample)];
    state.lotLayers={0:[op,refused],3:[lot(65),lot(66)]};
    await select(sample);
    await number.fill('65');
    assert(await analyse.isHidden());
    assert.equal(await page.locator('#lp-pq-capacity .lp-lot-document').count(),0);
    for(const changed of ['', 'lot', 'empty', 'amendment', 'parent']){
      await page.reload({waitUntil:'domcontentloaded'});
      state.lotLayers={0:[op,refused],3:[lot(65)]};
      await select(sample);
      await number.fill('66');
      assert(await analyse.isHidden());
      await number.fill('');
      assert.match(await analyse.innerText(),/limite municipal do lote 65/);
      // Unidade proposta: o lote do alvará substitui a pergunta do cadastro e a ficha deixa de pedir a área.
      {const unit=page.locator('#lp-unit-lot');assert(await unit.isVisible(),'Lote proposto como unidade');assert.match(await unit.innerText(),/Lote 65[\s\S]*Analisar este lote[\s\S]*Não é este/u);assert(await page.locator('#lp-cad-offer').isHidden(),'Sem pergunta do cadastro enquanto o lote é proposto');
       if(await page.locator('#lp-point-quick').evaluate(e=>e.classList.contains('lp-lot-mode')))assert(await pq(page,'#lp-pq-area').isHidden(),'Sem pedido de área num lote com quadro');
       if(changed==='lot'){await unit.getByText('Não é este').click();assert(await unit.isHidden(),'Lote recusado');}}
      await pq(page,'#lp-pq-use').selectOption({label:'Comércio / serviços'});
      if(changed==='lot')state.lotLayers[3]=[lot(66)];
      if(changed==='empty')state.lotLayers={0:[],3:[]};
      if(changed==='amendment')state.lotLayers[0]=[refused,{...op,properties:{...op.properties,alteracoes:'5'}}];
      if(changed==='parent')state.lotLayers[0]=[refused,{...op,properties:{...op.properties,objectid:1111}}];
      await analyse.click();
      await page.locator('.lp-area-split').waitFor();
      assert.match(await page.locator('.lp-land-size').innerText(),/Limite municipal · lote 65/);
      assert.equal(await card.locator('.lp-lot-document').count(),changed?0:1);
      if(changed)assert.match(await card.innerText(),/não confirmou o mesmo lote/);
      await page.click('#lp-open-pdf');
      assert.equal(await page.locator('#lp-report-use').inputValue(),'Comércio / serviços');
      assert(await page.locator('#lp-caves').isHidden());
      if(changed)await page.locator('#lp-report-use').selectOption({label:'Habitação'});
      assert.notEqual(await page.locator('#lp-report-area').inputValue(),area);
      await page.click('#lp-report-generate');
      await pdf.waitFor();
      const text=await pdf.innerText();
      assert.match(text,/Limite municipal · lote 65/);
      assert.doesNotMatch(text,/Cadastro DGT · contorno|Alvará 209 · lote 66/);
      if(changed){
        assert.match(text,/não confirmou o mesmo lote/);
        assert.doesNotMatch(text,/576 m² de construção|Cenário base pelo índice global|m² por cave/);
      }
      else assert.match(text,/576 m² de construção · 3 pisos · 6 fogos/);
      await closeDialogs(page);
    }
  }finally{delete state.testZones;state.lotLayers=null;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyPermit176({page,state,select}){
  // Contornos municipais arredondados. Operação simulada com atributos do registo 1313.
  const source=(await readJson('data/palmela-loteamentos-sig.json')).records.find(p=>p.objectid===1313);
  const op={type:'Feature',properties:source,geometry:{type:'Polygon',coordinates:[[[-8.946,38.602],[-8.945,38.602],[-8.945,38.604],[-8.946,38.604],[-8.946,38.602]]]}};
  const report=page.locator('#lp-preview-content'),point=page.locator('#lp-pq-findings');
  const validate=async (scope,area)=>{
    if(scope===report){
      const table=report.locator('.lp-r-capacity');
      assert.match(normalize(await table.innerText()),/area do lote no titulo 420 m².*habitacao.*164 m².*anexos 25 m².*sem teto pela regra/);
      assert.equal((await report.innerText()).split("Confirmar vigência do título e correspondência ao prédio.").length,2);
    }else assert.match(await scope.innerText(),/420 m² por lote, 164 m².*25 m² para anexos/);
    assert((await scope.innerText()).includes('cerca de '+area+' m²'));
    assert.equal(await scope.locator('a[href$="alvara_176_adt11.pdf"]').count(),1);
    if(scope===report){
      for(const suffix of ['alvara_176.pdf','ps_L-49_82_adt11.pdf','alvara_176.htm'])
        assert.equal(await report.locator('a[href$="'+suffix+'"]').count(),1,suffix);
      assert.doesNotMatch(await report.innerText(),/confirmação de inexistência|Documentação a obter junto do município: alvará|m² por cave/);
      assert.match(await report.locator('.lp-r-parking').innerText(),/não quantifica lugares/);
      assert.equal((await report.innerText()).split('dez ficheiros de alteração').length,2);
    }
  };
  try{
    for(const [objectid,n,area,pt,ring] of [
      [6235,'11',415,[-8.945572424,38.603013532],[[-8.9454473,38.6028785],[-8.9455582,38.6031698],[-8.9456966,38.603149],[-8.9455877,38.6028569]]],
      [11835,'11A',406,[-8.94540664,38.603024488],[[-8.9454473,38.6028785],[-8.9453099,38.6028996],[-8.9453276,38.602945],[-8.9453738,38.6030637],[-8.9454231,38.6031902],[-8.9455582,38.6031698]]]
    ]){
      const sample={...fixtures.find(f=>f.municipio==='palmela'),pt};
      const lot={type:'Feature',geometry:{type:'Polygon',coordinates:[[...ring,ring[0]]]},properties:{objectid,n_processo:'L-49/82',id_lote:'L-49/82_'+n,n_lote:n,n_pisos_ab:0,n_fogos:0}};
      state.lotLayers={0:[op],3:[lot]};state.testZones=[{...feature(sample),geometry:op.geometry}];
      await select(sample);await validate(point,area);
      await preview(page);await validate(report,area);await closeDialogs(page);
      const number=page.locator('#lp-lot-number');
      await number.fill('12');
      assert.doesNotMatch(await point.innerText(),/164 m²/);
      await number.fill(n);
      await page.locator('#lp-analyse-lot').click();
      await page.locator('.lp-area-split').waitFor();
      await validate(page.locator('#aml-area-results'),area);
      await page.click('#lp-open-pdf');await page.locator('#lp-report-generate').click();
      await page.locator('#lp-report-preview').waitFor();
      await validate(report,area);await closeDialogs(page);
    }
  }finally{delete state.testZones;state.lotLayers=null;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyPermit220({page,state,select}){
  // Contorno de Palmela (4194) arredondado a sete decimais. Operação e restantes serviços simulados.
  const ring=[[-8.9165828,38.5897973],[-8.9164929,38.5895692],[-8.9162784,38.5896221],[-8.9162673,38.5896257],[-8.9162572,38.5896307],[-8.9162483,38.5896371],[-8.916241,38.5896445],[-8.9162355,38.5896528],[-8.9162318,38.5896618],[-8.9162302,38.5896711],[-8.9162307,38.5896805],[-8.9162332,38.5896897],[-8.9163035,38.5898662]];
  const sample={...fixtures.find(f=>f.municipio==='palmela'),pt:[-8.916399897,38.589718545]};
  const op={...feature(sample),properties:{objectid:79,nprocesso:'L-16/97',numalvara:'220',alteracoes:'8',sitproc:'Emissão de Alvará',docalvara:'https://geoportal.cm-palmela.pt/docs/gest_urb/loteamentos/alvaras/alvara_220.htm'}};
  op.geometry={type:'Polygon',coordinates:[[[-8.917,38.589],[-8.916,38.589],[-8.916,38.590],[-8.917,38.590],[-8.917,38.589]]]};
  const lot={type:'Feature',geometry:{type:'Polygon',coordinates:[[...ring,ring[0]]]},properties:{objectid:4194,n_processo:' ',id_lote:' ',n_lote:'41',n_pisos_ac:0,n_pisos_ab:0,n_fogos:0}};
  const capacity=page.locator('#lp-pq-capacity'),number=page.locator('#lp-lot-number');
  try{
    state.lotLayers={0:[op],3:[]};
    await select(sample);
    await number.fill('41');
    assert.equal(await capacity.locator('.lp-lot-document').count(),0);
    await number.fill('42');
    await page.locator('#lp-lot-note').getByText(/42 consta como suprimido/).waitFor();
    for(const bad of [{...lot,geometry:op.geometry},{...lot,properties:{...lot.properties,n_processo:'L-19/80'}}]){
      state.lotLayers[3]=[bad];await select(sample);
      assert.equal(await capacity.locator('.lp-lot-document').count(),0);
    }
    const unclear={...op,properties:{objectid:733,nprocesso:'L-24/82',sitproc:'Informação não disponível'}};
    state.lotLayers={0:[op,unclear],3:[lot]};
    await select(sample);
    const gaps=page.locator('#lp-pq-findings .lp-gaps');
    assert.match(await gaps.innerText(),/L-24\/82/);
    assert.equal(await gaps.locator('a[href$="alvara_220_adt8.pdf"]').count(),1);
    assert.equal(await capacity.locator('.lp-lot-document').count(),0);
    await preview(page);
    const report=page.locator('#lp-preview-content');
    assert.equal(await report.locator('.lp-gaps a[href$="alvara_220_adt8.pdf"]').count(),1);
    assert.equal(await report.locator('.lp-lot-document').count(),0);
    await closeDialogs(page);
    await number.fill('42');
    assert.equal(await gaps.locator('a[href$="alvara_220_adt8.pdf"]').count(),0);
    state.lotLayers[0]=[op];
    state.lotLayers[3]=[lot];state.testZones=[{...feature(sample),geometry:op.geometry}];
    await select(sample);
    assert.match(await capacity.innerText(),/250 m² de habitação/);
    await page.locator('#lp-analyse-lot').click();
    await page.locator('.lp-area-split').waitFor();
    assert.match(await page.locator('.lp-decision').innerText(),/60 para 161 m²/);
    await page.click('#lp-open-pdf');
    assert(await page.locator('#lp-caves').isHidden());
    await page.click('#lp-report-generate');
    const pdf=page.locator('#lp-preview-content');
    await pdf.waitFor();
    const text=await pdf.innerText();
    assert.match(text,/Habitação unifamiliar/);
    assert.match(text,/inferior a 2,40 m/);
    assert.match(text,/dois lugares à superfície/);
    assert.doesNotMatch(text,/Sem cave indicada|411 m²|m² por cave/);
    assert(await pdf.locator('a[href$="alvara_220_adt8.pdf"]').count()>0);
    assert.equal(await page.locator('.lp-area-split').getByText(/em comum/).count(),0);
    await closeDialogs(page);
    // Triângulo interior ao lote 41. Só o perímetro e os serviços auxiliares são simulados.
    const part=structuredClone(lot);
    part.geometry.coordinates=[[[-8.91645,38.58968],[-8.91636,38.58968],[-8.91636,38.58974],[-8.91645,38.58968]]];
    await page.locator('#lp-import-file').setInputFiles({name:'parte.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(part))});
    const note=/Lote 41 · .* em comum \(3,9% do lote\)/;
    await page.locator('.lp-area-split').filter({hasText:note}).waitFor();
    assert.match(await page.locator('.lp-area-split').innerText(),note);
    await page.locator('#aml-export').evaluate(b=>b.click());await page.click('#lp-report-generate');await pdf.waitFor();
    assert.match(await pdf.innerText(),note);
    assert.equal(await pdf.locator('.lp-lot-document').count(),0);
  }finally{delete state.testZones;state.lotLayers=null;await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyRuralHousing({page,select}){
  const base=fixtures.find(f=>f.municipio==='alcochete');
  const sample={...base,designation:'Espaço rural agrícola',sourceDate:'2024-07-30',
    row:{...base.row,classe:'Solo Rústico',categoria:'Espaço Agrícola',situacaoPdm:'Vigente'}};
  const field=pq(page,'#lp-pq-area'),notice=page.locator('#lp-pq-use-notice');
  await page.reload({waitUntil:'domcontentloaded'});
  await select(sample);
  await field.fill('29999.99');
  assert.match(await notice.innerText(),/n.º 5/);
  assert.doesNotMatch(await notice.innerText(),/900 m²/);
  await field.fill('30000');
  assert.match(await notice.innerText(),/total de 600 m²/);
  await field.fill('45000');
  assert.match(await notice.innerText(),/dois limites coincidem/);
  await field.fill('73532');
  const read=async host=>(await host.innerText()).replace(/[\s\u00a0]/g,'');
  assert.match(await read(notice),/73532m²×0,02=1470,64m².*900m².*450m²porpiso/);
  await page.locator('#lp-pq-pdf').click();
  const report=page.locator('#lp-report-use-notice'),dwell=page.locator('#lp-report-dwellings');
  assert.match(await report.innerText(),/Capacidade por verificar/);
  await page.locator('#lp-report-operation').selectOption({label:'Reabilitação de edifício existente'});
  assert.doesNotMatch(await report.innerText(),/900 m²/);
  await page.locator('#lp-report-operation').selectOption({label:'Construção nova'});
  await page.locator('#lp-storeys summary').click();
  await page.locator('#lp-floor-cap').fill('2');
  await page.locator('#lp-footprint-area').fill('450');
  assert.doesNotMatch(await page.locator('#lp-floor-live').innerText(),/excede/);
  await page.locator('#lp-footprint-area').fill('500');
  assert.match(await page.locator('#lp-floor-live').innerText(),/excede a referência total de 900 m²/);
  await page.locator('#lp-report-dwellings').evaluate(el=>el.closest('details').open=true);
  await dwell.fill('3');
  assert.match(await report.innerText(),/ultrapassa os 2 fogos/);
  await page.locator('#lp-report-generate').click();
  const pdf=page.locator('#lp-preview-content');
  await pdf.waitFor();
  assert.match(await read(pdf),/1470,64m².*450m²porpiso/);
  assert.match(await pdf.innerText(),/ultrapassa os 2 fogos/);
  await closeDialogs(page);
  await page.reload({waitUntil:'domcontentloaded'});
}

async function verifyFireClass({page,select,state}){
  // Valores observados em dois registos da Moita. Geometrias de teste, incluindo contacto só pelo limite.
  const source=fixtures.find(f=>f.municipio==='moita'),[x,y]=source.pt;
  const f={...source,dtcc:'1506',designation:'Solo Urbano - Espaços Habitacionais - Tipo 1',sourceDate:'2025-04-14T00:00:00',
    row:{...source.row,classe:'Solo Urbano',categoria:'Espaço Habitacional',situacaoPdm:'Vigente'}};
  const zone=feature(f);zone.properties.registo_ou_deposito='03.15.06/PDM/02/2025/99';
  const low={...zone,id:368565,properties:{fid:368565,tipologia:'Muito Baixa'}};
  const blank={...zone,id:398106,properties:{fid:398106,tipologia:null}};
  const edge={...blank,geometry:structuredClone(blank.geometry)};
  const east=x+.00005;
  for(const p of edge.geometry.coordinates[0])p[0]=p[0]===east?east+.0001:east;
  let fires=[blank];
  const route='**/collections/srup_perigosidade_inc_rural/items?*',reply=r=>r.fulfill({headers:cors,json:collection(fires)});
  const gap='.lp-gap a[href$="/srup_perigosidade_inc_rural/items/398106?f=html"]';
  const point=page.locator('#lp-point-quick'),report=page.locator('#lp-preview-content');
  const imported=async()=>{
    await page.locator('#lp-import-file').setInputFiles({name:'teste.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(zone))});
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    return page.locator('#aml-area-results');
  };
  try{
    await page.route(route,reply);state.testZones=[zone];
    for(const missing of [true,false]){
      fires=missing?[blank]:[low,edge];
      await page.reload({waitUntil:'domcontentloaded'});await select(f);
      assert.equal(await point.locator(gap).count(),Number(missing));
      // Classe por confirmar suspende a simulação. Classe baixa conhecida deixa simular, com ressalva (decisão de 17/12/2026).
      assert.equal(await point.locator('.lp-try-lot').count(),Number(!missing));
      // Incêndio de classe baixa deixou de ser o próximo passo (especificação de textos, F13): a classe continua visível nas incidências.
      if(!missing)assert.doesNotMatch(await point.innerText(),/Próximo passo\s*Incêndio rural/);
      await page.locator('#lp-pq-pdf').click();await page.locator('#lp-report-operation').selectOption({label:'Loteamento'});
      assert.match(await page.locator('#lp-operation-live').innerText(),missing?/classe de incêndio rural está por confirmar/:/Indique a área|Com ressalva · Perigosidade de incêndio rural/);
      await page.locator('#lp-report-generate').click();await report.waitFor();
      assert.equal(await report.locator(gap).count(),Number(missing));
      if(missing)assert.equal(await report.locator('.lp-moita-lot').count(),0);else if(await report.locator('.lp-moita-lot').count())assert.match(await report.innerText(),/Com ressalva · Perigosidade de incêndio rural/);
      if(!missing)assert.match(await report.innerText(),/Muito Baixa/);
      await closeDialogs(page);
      const land=await imported();
      assert.equal(await land.locator(gap).count(),Number(missing));
      if(!missing)assert.match(await land.innerText(),/Muito Baixa/i);
      await page.locator('#aml-export').evaluate(b=>b.click());await page.locator('#lp-report-generate').click();await report.waitFor();
      assert.equal(await report.locator(gap).count(),Number(missing));
      await closeDialogs(page);
    }
  }finally{state.testZones=null;await closeDialogs(page);await page.unroute(route,reply);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifyMoitaLots({page,select,state}){
  // Identificadores e pontos da consulta CRUS de 16-12-2026. Contorno e restantes respostas simulados.
  const source=fixtures.find(x=>x.municipio==='moita'),deposit='03.15.06/PDM/02/2025/99';
  const form=page.locator('#lp-operation-live'),op=page.locator('#lp-report-operation'),pdf=page.locator('#lp-preview-content');
  const offer=page.locator('#lp-pq-capacity .lp-try-lot');
  const data=[[1,208105,[-9.0098453,38.6441518],6000,'35 a 45'],[2,208090,[-9.0111770,38.6558922],7000,'50 a 65']];
  try{
    for(const [type,fid,pt,atc,range] of data){
      const f={...source,pt,fid,dtcc:'1506',designation:'Solo Urbano - Espaços Habitacionais - Tipo '+type,
        sourceDate:'2025-04-14T00:00:00',row:{...source.row,classe:'Solo Urbano',categoria:'Espaço Habitacional',situacaoPdm:'Vigente'}};
      const zone=feature(f);zone.properties.registo_ou_deposito=deposit;
      state.testZones=[zone];
      await select(f);
      const link='a[href*="moita.city-platform.com/v2/app?a=epl&z=17&c="]';
      assert.equal(await page.locator('#lp-pq-findings '+link).getAttribute('href'),
        'https://moita.city-platform.com/v2/app?a=epl&z=17&c='+pt[1].toFixed(7)+','+pt[0].toFixed(7));
      await offer.click();
      assert.equal(await op.inputValue(),'Loteamento');
      if(type===1)assert.match(await form.innerText(),/4 fogos · 35 a 45 fogos/);
      await page.locator('#lp-report-area').fill('100');
      assert.match(await form.innerText(),/Nenhum número inteiro/);
      await page.locator('#lp-report-area').fill('10000');
      assert((await form.innerText()).includes(atc+' m² de construção total'));
      assert((await form.innerText()).includes(range+' fogos em 1 ha'));
      await op.selectOption({label:'Construção nova'});
      assert(await form.isHidden());
      await op.selectOption({label:'Loteamento'});
      await page.locator('#lp-report-use').selectOption({label:'Indústria / logística'});
      assert(await form.isHidden());
      await page.locator('#lp-report-use').selectOption({label:'Habitação'});
      await page.getByText('Programa pretendido (opcional)',{exact:true}).click();
      await page.locator('#lp-report-dwellings').fill('46');
      assert((await form.innerText()).includes(type===1?'acima do intervalo':'abaixo do intervalo'));
      const compatible=type===1?'10222,23 m² e 13142,85 m²':'7076,93 m² e 9200 m²';
      const compact=t=>t.replace(/(\d)\s+(?=\d)/g,'$1');
      assert(compact(await form.innerText()).includes(compatible));
      await page.locator('#lp-report-dwellings').fill('1.5');
      assert.doesNotMatch(await form.innerText(),/área de loteamento entre/);
      await page.locator('#lp-report-dwellings').fill(type===1?'45':'50');
      assert(compact(await form.innerText()).includes(type===1?'entre 10000 m²':'e 10000 m²'));
      const spaces=page.locator('#lp-palm-live .lp-moita-spaces'),choice=page.locator('#lp-moita-collective');
      assert.equal(await choice.isVisible(),false);
      await page.fill('#lp-report-target','1200');
      assert.equal(await spaces.count(),0);
      await choice.check({timeout:3000});
      assert.match(await spaces.innerText(),/280 m²[\s\S]*350 m²/);
      await page.fill('#lp-report-existing','80');
      assert.equal(await spaces.count(),0);
      await page.fill('#lp-report-existing','0');
      assert.equal(await choice.isChecked(),false);
      await choice.check();
      await page.fill('#lp-report-target','2400');
      assert.equal(await choice.isChecked(),false);
      await choice.check();
      assert.match(await spaces.innerText(),/560 m²[\s\S]*700 m²/);
      await page.locator('#lp-report-dwellings').fill('46');
      await page.locator('#lp-report-generate').click();await pdf.waitFor();
      assert.match(await pdf.locator('.lp-moita-spaces').innerText({timeout:3000}),/560 m²[\s\S]*700 m²/);
      const text=await pdf.innerText();
      assert(compact(text).includes(compatible));
      assert(text.includes(range+' fogos em 1 ha')&&text.includes(atc+' m² de construção total'));
      assert.doesNotMatch(text,/Moita · 1 lugar por fogo|Construção por IUS/);
      assert.equal(await pdf.locator(link).count(),1);
      await closeDialogs(page);
      if(type===1){
        await offer.click();
        await page.fill('#lp-report-area','1000');
        await page.click('#lp-report-parking > summary');
        await page.selectOption('#lp-lx-type','moradia');
        const parking=page.locator('#lp-park-live');
        for(const [i,n] of [1,2,1].entries())await page.fill('#lp-park-m'+i,String(n));
        assert.equal(await page.inputValue('#lp-report-dwellings'),'4');
        assert.match(await parking.innerText(),/Lugares de base\s+8[\s\S]*20%\s+1,6/);
        assert.match(await parking.innerText(),/112 m²[\s\S]*140 m²/);
        await page.getByText('Programa pretendido (opcional)',{exact:true}).click();
        await page.fill('#lp-report-target','540');
        assert.match(await parking.innerText(),/não corresponde aos escalões/);
        await page.fill('#lp-report-target','840');
        assert.match(await form.innerText(),/excede em 240 m²/);
        assert(await choice.isDisabled());
        await page.fill('#lp-report-existing','40');
        assert.doesNotMatch(await parking.innerText(),/112 m²/);
        await page.fill('#lp-report-existing','0');
        await page.selectOption('#lp-lx-type','coletiva');
        assert.equal(await page.inputValue('#lp-report-dwellings'),'');
        await page.selectOption('#lp-lx-type','moradia');
        assert(await choice.isDisabled());
        await page.click('#lp-report-generate');await pdf.waitFor();
        const house=await pdf.locator('.lp-r-parking').innerText();
        assert.match(await pdf.innerText(),/excede em 240 m²/);
        assert.match(house,/4 moradias comuns[\s\S]*112 m²[\s\S]*140 m²/);
        assert.doesNotMatch(house,/habitação coletiva comum|1 lugar por fogo/);
        await closeDialogs(page);
        await page.locator('#lp-import-file').setInputFiles({name:'moita-teste.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(f)))});
        await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
        const land=page.locator('#aml-area-results');
        await land.locator('.lp-try-lot').click();
        assert.match(await form.innerText(),/do perímetro/);
      if(!await page.locator("#lp-report-dwellings").isVisible())await page.getByText("Programa pretendido (opcional)",{exact:true}).click();
      await page.locator('#lp-report-dwellings').fill('46');
      assert(compact(await form.innerText()).includes(compatible));
        await page.locator('#lp-report-area').fill('10000');assert.match(await form.innerText(),/Cálculo suspenso/);
      assert.doesNotMatch(await form.innerText(),/área de loteamento entre/);
        await closeDialogs(page);
        await page.reload({waitUntil:'domcontentloaded'});
      }else{
        const conflict={...zone,id:fid+1,properties:{...zone.properties,registo_ou_deposito:'outro'}};
        for(const [zones,fail] of [[[zone,conflict],false],[[feature(f)],false],[[zone],true]]){
          state.testZones=zones;await select(f,fail);
          assert.equal(await offer.count(),0);
          await page.locator('#lp-pq-pdf').click();await op.selectOption({label:'Loteamento'});
          assert(!await form.locator('.lp-moita-lot').count());
          await page.locator('#lp-report-target').evaluate(el=>{el.value='1200';el.dispatchEvent(new Event('input',{bubbles:true}));});
          assert.equal(await page.locator('#lp-moita-collective').isDisabled(),!fail);
          if(fail){
            await page.locator('#lp-moita-collective').evaluate(el=>el.click());
            assert.match(await page.locator('#lp-palm-live').textContent(),/não confirma.*280 m².*350 m²/);
            assert.equal(await form.locator('.lp-moita-lot').count(),0);
          }
          await closeDialogs(page);
        }
      }
    }
  }finally{state.testZones=null;await closeDialogs(page);}
}

async function verifyUse({page,select,state}){
  const scenario=(city,designation,sourceDate,categoria='Espaço de Atividades Económicas')=>{
    const f=fixtures.find(x=>x.municipio===city);
    return {...f,designation,sourceDate,row:{...f.row,classe:'Solo Urbano',categoria,situacaoPdm:'Vigente'}};
  };
  const ind='Indústria / logística',home='Habitação',use=page.locator('#lp-report-use');
  const notice=page.locator('#lp-report-use-notice'),live=page.locator('#lp-floor-live');
  const pct=page.locator('#lp-footprint-test'),pavilion=page.locator('#lp-pavilion-apply');
  const pdf=page.locator('#lp-preview-content');
  const residential=scenario('setubal','Solo Urbano - Espaços Habitacionais Consolidados — Tipo I','2025-01-28','Espaço Habitacional');
  await select(residential);
  await pq(page,'#lp-pq-use').selectOption({label:ind});
  assert.match(await page.locator('#lp-pq-use-notice').innerText(),/Indústria em zona habitacional/);
  await page.locator('#lp-pq-pdf').click();
  assert.match(await notice.innerText(),/art. 122.º/);
  assert.equal(await page.locator('#lp-abc-height').count(),0);
  assert(await page.locator('#lp-report-dwellings').isDisabled());
  assert(await pavilion.isHidden());
  await pct.fill('45');
  assert.match(await live.innerText(),/450 m²/);
  await page.locator('#lp-floor-cap').fill('2');
  assert.match(await live.innerText(),/900 m²/);
  await use.selectOption({label:home});
  assert(await notice.isHidden());
  assert.equal(await pct.inputValue(),'');
  await use.selectOption({label:ind});
  assert.equal(await pct.inputValue(),'45');
  await page.locator('#lp-report-generate').click();
  await pdf.waitFor();
  assert.match(await pdf.innerText(),/Indústria em zona habitacional/);
  assert.match(await pdf.innerText(),/900 m²/);
  await closeDialogs(page);
  const uae=scenario('alcochete','Espaço Urbano de Atividades Económicas - UAE1','2024-07-30');
  const od=scenario('odivelas','Espaço de Atividades Económicas Consolidados','2024-09-06');
  for(const [sample,rate] of [[uae,50],[od,60]]){
    const pattern='**/collections/cadastro/items?*';
    const reply=r=>r.fulfill({headers:cors,json:collection([{...feature(sample),id:'mock-use',properties:{}}])});
    await page.route(pattern,reply);
    try{
      await page.reload({waitUntil:'domcontentloaded'});
      await select(sample);
      if(sample===uae){
        const reference=page.locator('#out .lp-uae-area');
        await reference.waitFor();
        assert.match(await reference.innerText(),/500 m² de projeção/);
        await pq(page,'#lp-pq-area').fill('1200');
        assert.match(await reference.innerText(),/600 m² de projeção/);
        await pq(page,'#lp-pq-area').fill('1000');
        await pq(page,'#lp-pq-use').selectOption({label:ind});
        await page.locator('#lp-pq-pdf').click();
        const example=page.locator('#lp-uae-example');
        assert.match(await example.innerText(),/1000 m² × 50% = 500 m².*1 piso = 500 m²/);
        assert.match(await example.innerText(),/250 m² para outros pavimentos.*250 m².*100 m²/);
        assert.match(await example.innerText(),/REN por verificar/);
        assert.match(await example.innerText(),/8000 m³.*16 m.*20 m.*400 m²/);
        assert.equal(await pct.inputValue(),'');
        assert.equal(await live.innerText(),'');
        await page.locator('#lp-report-generate').click();
        await pdf.waitFor();
        assert.match(await pdf.innerText(),/ABC com 1 piso = 500 m²/);
        assert.match(await pdf.innerText(),/8000 m³.*20 m.*400 m²/);
        await closeDialogs(page);
        await pq(page,'#lp-pq-use').selectOption({label:home});
      }
      await page.locator('#lp-cad-offer').getByText('Analisar terreno').click();
      await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
      const landUse=page.locator('#lp-area-use');
      await landUse.selectOption({label:ind});
      if(sample===uae)assert.match(await page.locator('#aml-area-results .lp-uae-area').innerText(),/20 m de altura uniforme/);
      await page.locator('.lp-land-actions button').click();
      assert.equal(await use.inputValue(),ind);
      await closeDialogs(page);
      await landUse.selectOption({label:home});
      await page.locator('#aml-export').evaluate(b=>b.click());
      if(sample===uae){
        assert.match(await notice.innerText(),/proíbe novos edifícios/);
        assert(await page.locator('#lp-storeys').isHidden());
        const op=page.locator('#lp-report-operation');
        await op.selectOption({label:'Reabilitação de edifício existente'});
        assert.doesNotMatch(await notice.innerText(),/proíbe novos edifícios/);
        assert(await page.locator('#lp-storeys').isVisible());
        await op.selectOption({label:'Construção nova'});
      }
      await use.selectOption({label:ind});
      assert.match(await notice.innerText(),new RegExp(rate+'%'));
      if(sample===uae){
        assert(await pavilion.isHidden(),'REN por confirmar impede a sugestão de implantação');
        assert(await page.locator('#aml-area-results .lp-uae-area').isVisible());
        assert(await page.locator('#lp-uae-example').isVisible());
        await pct.fill('40');
        assert(await page.locator('#lp-uae-example').isHidden());
        assert.match(await live.innerText(),/ABC potencial/);
        await pct.fill('51');
        assert.match(await live.innerText(),/implantação acima dos 50%/);
        await closeDialogs(page);
        continue;
      }
      assert(await pavilion.isVisible());
      assert(!await pavilion.isChecked());
      await pavilion.check();
      assert.match(await live.innerText(),new RegExp(rate+'%'));
      assert(await pct.isDisabled());
      await page.locator('#lp-report-generate').click();
      await pdf.waitFor();
      assert.match(await pdf.innerText(),/Aplicação ao terreno por confirmar/);
      await closeDialogs(page);
    }finally{await page.unroute(pattern,reply);}
  }
  const [x]=uae.pt;
  try{
    for(const mixed of [false,true]){
      const west=feature(uae),east=feature({...uae,fid:-2,designation:mixed?'Outra zona de ensaio':uae.designation.replace('UAE1','UAE2')});
      for(const a of west.geometry.coordinates[0])if(a[0]>x)a[0]=x;
      for(const a of east.geometry.coordinates[0])if(a[0]<x)a[0]=x;
      state.testZones=[west,east];
      await page.reload({waitUntil:'domcontentloaded'});
      await page.locator('#lp-import-file').setInputFiles({
        name:'limite.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(uae))),
      });
      await page.locator('.lp-area-split').waitFor();
      await page.click('#lp-open-pdf');
      assert(await page.locator('#lp-storeys').isHidden());
      await page.click('#lp-report-generate');
      await pdf.waitFor();
      assert.match(await pdf.innerText(),mixed?/Analise separadamente a restante área/:/Habitação nova proibida na regra/);
      if(mixed)assert.match(await pdf.locator('.lp-r-verdict').innerText(),/Restrição parcial/);
      assert.doesNotMatch(await pdf.locator('.lp-r-capacity').innerText(),/ABC potencial|Cenário base pelo índice/);
      await closeDialogs(page);
    }
  }finally{delete state.testZones;}
  await page.reload({waitUntil:'domcontentloaded'});
}

async function verifyLocalLayers({page,state,select}){
  const sample=fixtures.find(f=>f.municipio==='lisboa');
  state.localTest={calls:0};
  const panel=page.locator('#lp-local');
  try{
    await select(sample);
    const here=panel.locator('[data-layer="here-renv"]');
    assert.equal(await page.locator('#lp-local-legend .li').count(),0);
    assert.equal(state.localTest.calls,0);
    const base=panel.locator('[data-layer="here-crus"]'),zones=page.locator('#btZones');
    const coords=await page.locator('#lp-pq-coords').textContent();
    assert.equal(await base.getAttribute('aria-pressed'),'true');
    await base.click();
    assert.equal(await zones.getAttribute('aria-pressed'),'false');
    assert(await page.locator('#legend').isHidden());
    await zones.click();
    assert.equal(await base.getAttribute('aria-pressed'),'true');
    assert(await page.locator('#legend').isVisible());
    await base.click();
    assert.equal(await page.locator('#lp-pq-coords').textContent(),coords);
    const tools=page.locator('#lp-tools'),near=tools.locator('#lp-near-tools');
    const radius=near.locator('#lp-local-radius'),output=near.locator('.lp-local-output');
    assert.equal(await panel.getByRole('button',{name:/^(No ponto|Perto|Todas)$/}).count(),0);
    assert.equal(await panel.locator('#lp-local-radius').count(),0);
    assert(await radius.isHidden());
    await here.click();
    assert.equal(await here.getAttribute('aria-pressed'),'true');
    await here.click();
    assert.equal(await here.getAttribute('aria-pressed'),'false');
    if(!await tools.evaluate(t=>t.open))await tools.locator(':scope > summary').click();
    await near.locator('summary').first().click();
    assert(await radius.isVisible());
    assert(await base.isVisible());
    await radius.fill('1001');
    await radius.press('Enter');
    assert.match(await output.innerText(),/1 000 m/);
    assert.equal(state.localTest.calls,0);
    await near.getByText('50 m',{exact:true}).click();
    await output.locator('details').waitFor({state:'attached'});
    assert.equal(await output.locator('.lp-map-item').count(),0);
    await radius.fill('150');
    await radius.press('Enter');
    const nearby=output.locator('[data-layer="near-renv-0"]');
    await nearby.waitFor();
    assert.match(await nearby.innerText(),/ · 10\d m/);
    await nearby.click();
    assert.match(await page.locator('#lp-local-legend').textContent(),/Perto · .*10\d m/);
    assert.equal(await nearby.getAttribute('aria-pressed'),'true');
    await preview(page);
    assert.doesNotMatch(await page.locator('#lp-preview-content').innerText(),/distância aproximada ao elemento| · 10\d m\b/);
    await closeDialogs(page);
    await near.locator('summary').first().click();
    await nearby.waitFor({state:'detached'});
    assert(await radius.isHidden());
    await near.locator('summary').first().press('Enter');
    await radius.fill('75');
    assert.equal(await page.locator('#lp-local-legend .li').count(),0);
    assert.equal(await output.innerText(),'');
    assert.equal(state.localTest.calls,2);
    await select(fixtures.find(f=>f.municipio==='moita'));
    assert.equal(await page.locator('#lp-local-radius').count(),1);
    assert(await radius.isHidden());
    assert.equal(await output.innerText(),'');
    assert.equal(await panel.locator('[aria-pressed="true"].lp-map-item').count(),0);
    await base.click();
    assert.equal(await zones.getAttribute('aria-pressed'),'true');
  }finally{state.localTest=null;}
}

async function verifyLotNumber({page,state,select,preview}){
  const palm=fixtures.find(f=>f.municipio==='palmela'),seixal=fixtures.find(f=>f.municipio==='seixal');
  const panel=page.locator('#lp-lot-check'),number=panel.locator('input');
  const capacity=page.locator('#lp-pq-capacity'),report=page.locator('#lp-report-preview .lp-r-capacity');
  const lot={...feature(palm),properties:{n_lote:'012-A',n_processo:'SIM-1',area_lote:452,
    n_pisos_ac:3,n_pisos_ab:1,n_fogos:6,n_estacion:9,a_brt_cons:789,cercea:9.5,cota_solei:12}};
  const parent={...feature(palm),properties:{nprocesso:'SIM-1',numalvara:'SIM-33',numtotalfogos:224,
    plantasintesepdf:'https://example.org/planta.pdf'}};
  try{
    state.lotLayers={0:[parent],3:[lot]};
    await select(palm);
    assert.match(await panel.innerText(),/Lote 012-A no mapa · Alvará SIM-33/);
    assert(await page.locator('#lp-analyse-lot').isVisible());
    await number.fill('012-a');
    assert.match(await panel.innerText(),/Número coincidente/);
    assert.equal(await panel.locator('a[href="https://example.org/planta.pdf"]').count(),1);
    const metrics=[/N.º de pisos acima da cota\s*3/,/N.º de pisos abaixo da cota\s*1/,/Estacionamento\s*9/,/N.º de fogos\s*6/,/Cércea\s*9,5 m/];
    await preview();
    for(const node of [capacity,report]){
      const body=await node.textContent();
      for(const field of metrics)assert.match(body,field);
      assert.doesNotMatch(body,/224|N.º máximo de fogos/);
    }
    await closeDialogs(page);
    const areaField=pq(page,'#lp-pq-area');
    await areaField.fill('');
    await capacity.locator('.lp-pq-area-suggest').click();
    assert.equal(await areaField.inputValue(),'452');
    await number.fill('12-A');
    assert.equal(await areaField.inputValue(),'');
    await areaField.fill(area);
    await number.fill('12-B');
    assert.equal(await areaField.inputValue(),area);
    await number.fill('12-A');
    assert.match(await panel.innerText(),/Indicou o lote 12-A/);
    assert.doesNotMatch(await capacity.innerText(),/789/);
    await preview();
    assert.match(await report.innerText(),/Indicou o lote 12-A/);
    assert.doesNotMatch(await page.locator('#lp-report-preview').innerText(),/789 m²|Cota de soleira\s*12 m|N.º de fogos\s*6/);
    await closeDialogs(page);
    state.lotLayers[0]=[];
    await select(palm);
    await number.fill('012-A');
    assert.match(await panel.innerText(),/correspondência é incerta/);
    assert(await page.locator('#lp-analyse-lot').isHidden());
    assert.doesNotMatch(await capacity.innerText(),/789/);
    state.lotLayers[0]=[parent];
    const edge=structuredClone(lot);
    for(const p of edge.geometry.coordinates[0])if(p[0]<palm.pt[0])p[0]=palm.pt[0];
    state.lotLayers[3]=[edge];
    await select(palm);
    assert.match(await panel.innerText(),/correspondência é incerta/);
    assert.doesNotMatch(await capacity.innerText(),/789/);
    state.lotLayers={957:[{...feature(seixal),properties:{OBJECTID:4228,id_lot:'30A82',alvara:'8/88',numtotalfogos:224}}]};
    await select(seixal);
    assert.equal(await number.inputValue(),'');
    assert.match(await panel.innerText(),/Sabe o número do lote/);
    await number.fill('7-B');
    await preview();
    const channel='.lp-gap a[href*="servicosonline.cm-seixal.pt/"]';
    for(const node of [page.locator('#lp-pq-findings'),page.locator('#lp-preview-content')]){
      assert.equal(await node.locator(channel).count(),1);
      assert.match(await node.innerText(),/30A82 · alvará 8\/88.*Sem ligação no mapa/);
    }
    assert.doesNotMatch(await page.locator('#lp-preview-content').innerText(),/Documentação a obter junto do município: alvará/);
    for(const node of [panel,report]){
      assert.match(await node.textContent(),/Lote 7-B declarado, por localizar.*8\/88/);
      assert.doesNotMatch(await node.textContent(),/224/);
    }
    await closeDialogs(page);
    state.lotLayers[957][0].properties={OBJECTID:14001,id_lot:'TESTE',alvara:'DUVIDA',ADITAM_ALVARA:'<Null>'};
    await select(seixal);
    assert.doesNotMatch(await panel.innerText(),/Alvará DUVIDA/i);
    assert.match(await page.locator('#lp-pq-findings').innerText(),/TESTE.*não identifica um alvará/);
    state.lotLayers[957][0].properties={OBJECTID:4233,id_lot:'95A73',alvara:'4/81;10/24'};
    await select(seixal);
    await number.fill('27');
    await panel.locator('a[href*="aviso_aditamento_10_2024.pdf"]').waitFor();
    await pq(page,'#lp-pq-area').fill(area);
    await preview();
    for(const node of [panel,report]){
      assert.match(await node.textContent(),/uniu os lotes 26 e 27 num único lote com o número 26/);
      assert.doesNotMatch(await node.textContent(),/408 m²/);
    }
    await closeDialogs(page);
    await number.fill('27-A');
    assert.doesNotMatch(await panel.innerText(),/uniu os lotes/);
    await select(fixtures.find(f=>f.municipio==='lisboa'));
    assert.equal(await panel.isVisible(),false);
    assert.equal(await page.locator('#lp-pq-findings '+channel).count(),0);
    assert.equal(await number.inputValue(),'');
  }finally{state.lotLayers=null;await closeDialogs(page);}
}

async function verifyOeirasParking({page,select}){
 const sample=fixtures.find(f=>f.municipio==="oeiras");
 await select(sample);
 await page.locator("#lp-pq-pdf").click();
 const type=page.locator("#lp-oeiras-type"),live=page.locator("#lp-palm-live"),target=page.locator("#lp-report-target");
 await target.locator("xpath=ancestor::details[1]").locator(":scope > summary").click();
 assert(await type.isVisible());
 await target.fill("800");
 assert.equal(await live.innerText(),"");
 await type.selectOption("coletiva");
 const values=()=>live.locator("tr td:last-child").allTextContents();
 assert.deepEqual(await values(),["12","4,8"]);
 await type.selectOption("moradia");
 assert.match(await live.innerText(),/número de fogos/);
 await page.locator("#lp-report-dwellings").fill("3");
 assert.deepEqual(await values(),["8","1,5","9,5"]);
 await page.locator("#lp-report-use").selectOption({label:"Comércio / serviços"});
 assert.equal(await type.inputValue(),"");
 assert.equal(await live.innerText(),"");
 await type.selectOption("servicos");
 assert.deepEqual(await values(),["19,2","7,68"]);
 await type.selectOption("loja");
 await target.fill("500");
 assert.doesNotMatch(await live.innerText(),/ultrapassa/);
 await target.fill("501");
 assert.match(await live.innerText(),/ultrapassa/);
 await page.locator("#lp-report-use").selectOption({label:"Indústria / logística"});
 await type.selectOption("industria");
 await target.fill("1000");
 assert.deepEqual(await values(),["4","2"]);
 await page.locator("#lp-report-operation").selectOption({label:"Loteamento"});
 assert(await type.isHidden());
 assert.equal(await live.innerText(),"");
 await page.locator("#lp-report-operation").selectOption({label:"Construção nova"});
 assert.equal(await type.inputValue(),"");
 await page.locator("#lp-report-use").selectOption({label:"Habitação"});
 await target.fill("800");await type.selectOption("coletiva");
 await page.click("#lp-report-generate");
 const pdf=page.locator("#lp-preview-content .lp-r-parking").first();
 await pdf.waitFor();assert.match(await pdf.innerText(),/4,8/);
 assert.doesNotMatch(await pdf.innerText(),/Moradia unifamiliar/);
 await closeDialogs(page);
 const near={...sample,pt:[-9.2835611,38.7514033]};
 await select(near);
 assert.match(await page.locator("#lp-pq-findings").innerText(),/Interface de transporte próximo/);
 await preview(page);
 assert.match(await page.locator("#lp-preview-content").innerText(),/Interface de transporte próximo/);
 assert.equal(await page.locator('#lp-preview-content a[href$="1110_PO_Alteracoes_z3u2q92k.zip"]').count(),1);
 await closeDialogs(page);
}

async function verifyTalaide({page,select}){
 const sample=fixtures.find(f=>f.municipio==="cascais");
 await select({...sample,pt:[-9.311968,38.742991]});
 const block=page.locator("#lp-pq-findings .lp-nearby-sheets");
 await block.locator(":scope > summary").click();
 const plan=block.locator(".lp-plan-entry").filter({hasText:"os limites do GeoCascais"}).first();
 await plan.getByText("Documentos deste plano",{exact:true}).click();
 await plan.getByText("Consultar parcelas de Talaíde",{exact:true}).click();
 await plan.getByLabel("Parcela no plano de Talaíde").selectOption("P02");
 assert.match(await plan.innerText(),/232 a assegurar na P03/);
 await preview(page);
 const pdf=page.locator("#lp-preview-content");
 assert.equal(await pdf.locator('a[href$="0029200316.pdf#page=23"]').count(),1);
 assert.doesNotMatch(await pdf.innerText(),/232 a assegurar na P03/);
 await closeDialogs(page);
}

async function verifyCascaisParking({page,select}){
 const source=fixtures.find(f=>f.municipio==='cascais');
 await select(source);
 await page.locator('#lp-pq-pdf').click();
 assert(await page.locator('#lp-report-parking').isHidden(),'O plano específico deve impedir a aplicação automática do quadro geral.');
 await closeDialogs(page);
 const x={...source,pt:[-9.32785,38.71106]};
 await select(x);
 await page.locator('#lp-pq-pdf').click();
 await page.locator('#lp-report-operation').selectOption({label:'Loteamento'});
 const group=page.locator('#lp-report-parking'),live=group.locator('#lp-park-live');

 await group.locator(':scope > summary').click();
 for(const [i,n] of [[0,2],[1,1],[2,3]])await page.locator('#lp-park-c'+i).fill(String(n));
 const result=/Interior do lote\s+13\s+Públicos adicionais\s+6\s+Total\s+19/;
 assert.match(await live.innerText(),result);
 await page.locator('#lp-park-c3').fill('1');assert.match(await live.innerText(),/rácios sobrepostos/);
 assert.doesNotMatch(await live.innerText(),/Total/);
 await page.locator('#lp-park-c3').fill('');
 await page.locator('#lp-report-operation').selectOption({label:'Construção nova'});
 await page.locator('#lp-park-c0').fill('101');
 assert.match(await live.innerText(),/Mais de 100 lugares/);
 await page.locator('#lp-park-c0').fill('2');
 await page.fill("#lp-report-area","500");await page.click("#lp-caves summary");await page.fill("#lp-cave-percent","50");
 assert.match(await live.innerText(),/2 caves\s+2 caves\s+−1/);
 await page.fill("#lp-park-c3","1");assert.equal(await live.locator(".lp-cave-demand").count(),0);
 await page.fill("#lp-park-c3","");
 await page.locator('#lp-report-operation').selectOption({label:'Loteamento'});
 await page.locator('#lp-report-generate').click();
 const pdf=page.locator('#lp-preview-content');await pdf.waitFor();assert.match(await pdf.innerText(),result);
 await closeDialogs(page);
 await select(x);
 await page.locator('#lp-pq-pdf').click();
 await page.locator('#lp-report-use').selectOption({label:'Indústria / logística'});
 assert(await group.isHidden());
 await page.getByText('Programa pretendido (opcional)',{exact:true}).click();
 const sp=page.locator('#lp-program-units');
 await sp.fill('1010');
 const truck=/Ligeiros\s+10,1\s+Pesados\s+1,01\s+Total arredondado\s+12/;
 assert.match(await page.locator('#lp-palm-live').innerText(),truck);
 await page.locator('#lp-report-generate').click();
 await pdf.waitFor();assert.match(await pdf.innerText(),truck);
 await closeDialogs(page);
}

async function verifyProgramParking({page,select,state}){
  const palm=fixtures.find(f=>f.municipio==='palmela');
  await select(palm);
  await page.locator('#lp-pq-pdf').click();
  await page.getByText('Programa pretendido (opcional)',{exact:true}).click();
  const live=page.locator('#lp-palm-live'),units=page.locator('#lp-program-units'),use=page.locator('#lp-report-use');
  await page.locator('#lp-report-dwellings').fill('5');
  assert.match(normalize(await live.innerText()),/ligeiros · total 10 dos quais publicos 2,5/);
  await page.locator('#lp-pal-supply summary').click();
  const total=page.locator('#lp-pal-total'),pub=page.locator('#lp-pal-public');
  await total.fill("16");assert.match(await live.innerText(),/Indique o total/);
  for(const [t,p,max] of [[15,4,7],[16,3,6],[16,4,8],[16,0,0],[16,16,8]]){
    await total.fill(String(t));await pub.fill(String(p));
    assert((await live.innerText()).includes(max+" fogos no máximo"));
  }
  await pub.fill("17");assert.match(await live.innerText(),/não podem exceder/);
  await use.selectOption({label:'Turismo'});
  assert(await pub.isDisabled());assert.equal(await total.inputValue(),"");
  assert.equal(await live.innerText(),'');
  await units.fill('21');
  assert.match(normalize(await live.innerText()),/pesados · total 1,05/);
  await use.selectOption({label:'Indústria / logística'});
  assert.equal(await units.inputValue(),'');
  await units.fill('500');
  await page.locator('#lp-report-operation').selectOption({label:'Ampliação / alteração'});
  assert(await units.isDisabled());assert.equal(await live.innerText(),'');
  await page.locator('#lp-report-operation').selectOption({label:'Construção nova'});
  assert.equal(await units.inputValue(),'');await units.fill('500');
  const before=normalize(await live.innerText());
  assert.match(before,/ligeiros · total 7,5 dos quais publicos 2,5 pesados · total 1 dos quais publicos 0,5/);
  await page.locator('#lp-report-generate').click();
  const pdf=page.locator('#lp-preview-content');await pdf.waitFor();
  assert(normalize(await pdf.locator('.lp-palm-program').innerText()).includes(before));
  await closeDialogs(page);
  const x={...fixtures.find(f=>f.municipio==='moita'),pt:[-9.0098453,38.6441518],fid:208105,dtcc:'1506',designation:'Solo Urbano - Espaços Habitacionais - Tipo 1',sourceDate:'2025-04-14T00:00:00'};
  x.row={...x.row,classe:'Solo Urbano',categoria:'Espaço Habitacional',situacaoPdm:'Vigente'};
  const zone=feature(x);zone.properties.registo_ou_deposito='03.15.06/PDM/02/2025/99';
  try{
    state.testZones=[zone];await select(x);await page.locator('#lp-pq-pdf').click();
    await page.locator('#lp-report-area').fill('800');
    await page.locator('#lp-report-operation').selectOption({label:'Loteamento'});
    await page.locator('#lp-report-parking > summary').click();
    await page.locator('#lp-park-t1').fill('3');
    const p=page.locator('#lp-park-live');
    assert.match(normalize(await p.innerText()),/lugares de base 4,5 acrescimo publico 0,9 total aritmetico 5,4/);
    assert.equal(await page.locator('#lp-report-dwellings').inputValue(),'3');
    assert.match(await page.locator('#lp-operation-live').innerText(),/Proposta de 3 fogos/);
    await page.locator('#lp-save-mix').click();
    await page.locator('#lp-park-t1').fill('4');
    assert.match(normalize(await p.locator('.lp-mix-diff').innerText()),/base 4,5 6 \+1,5/);
    await page.locator('#lp-park-t1').fill('3');
    await page.locator('#lp-report-area').fill('');
    assert.equal(await page.locator('#lp-save-mix').isVisible(),false);
    assert.doesNotMatch(await p.innerText(),/Total aritmético/);
    await page.locator('#lp-report-area').fill('800');
    await page.locator('#lp-report-generate').click();await pdf.waitFor();
    assert.match(normalize(await pdf.innerText()),/total aritmetico 5,4/);
    assert(await pdf.locator('a[href$="0002000023.pdf#page=2"]').count());
  }finally{delete state.testZones;await closeDialogs(page);}
}

async function verifyMontijoCais({page,select}){
 const zones=/\/PDM_SIG\/MapServer\/(303|304|305|307|308)\/query\?/;
 await page.route(zones,r=>r.fulfill({headers:cors,json:{features:r.request().url().includes("/308/")?[{attributes:{OBJECTID:1,"CÓDIGO":"UMP","DESCRIÇÃO":"Teste municipal"}}]:[]}}));
 const identify="**/PDM_SIG/MapServer/identify?*";
 const square=d=>[[-8.97735-d,38.70129-d],[-8.97735+d,38.70129-d],[-8.97735+d,38.70129+d],[-8.97735-d,38.70129+d],[-8.97735-d,38.70129-d]];
 let probe=0;
 await page.route(identify,r=>r.fulfill({headers:cors,json:{results:[{layerId:308,attributes:{OBJECTID:"1","CÓDIGO":"UMP"},geometry:{spatialReference:{wkid:4326},rings:probe++?[square(.001)]:[square(.001),square(.0001)]}}]}}));
 const sample={...fixtures.find(f=>f.municipio==="montijo"),pt:[-8.97735,38.70129]};
 const apl="**/ORDENAMENTO/PDM/MapServer/17/query?*",culture="**/ORDENAMENTO/PDM_SIG/MapServer/298/query?*";
 const f=feature(sample);
 let inside=true;
 try{
   await page.route(apl,r=>r.fulfill({headers:cors,json:collection(inside?[{...f,properties:{OBJECTID:1,CATEGORIA_ESPACO:"Área de Instalação Portuária da APL"}}]:[])}));
   await page.route(culture,r=>r.fulfill({headers:cors,json:collection(inside?[{type:"Feature",geometry:null,properties:{OBJECTID:9,NOME:"Cais dos Vapores"}}]:[])}));
   await select(sample);
   const point=page.locator("#lp-pq-findings");
   assert.match(await point.innerText(),/Cais dos Vapores · A consulta do ponto/);
   assert.match(await point.innerText(),/área portuária da APL/);
   await page.locator("#lp-parameters .lp-montijo-reference").filter({hasText:"UMP · Teste municipal (camada 308)"}).waitFor({state:"attached"});
   const toggle=page.locator("#lp-parameters .lp-montijo-toggle");
   await toggle.evaluate(b=>b.click());
   await toggle.filter({hasText:"repetir"}).waitFor({state:"attached",timeout:4000});
   assert.equal(await page.locator(".lp-montijo-outline").count(),0);
   await toggle.evaluate(b=>b.click());
   await page.locator(".lp-montijo-outline").waitFor({state:"attached",timeout:4000});
   assert.equal(await page.locator('#lp-local [data-layer="here-mcult"]').count(),0);
   await preview(page);
   const pdf=page.locator("#lp-preview-content");
   assert.match(await pdf.innerText(),/proteção de 50 m/);
   assert.match(await pdf.textContent(),/UMP · Teste municipal/);
   assert.equal(await pdf.locator(".lp-montijo-toggle").count(),0);
   assert.equal(await pdf.locator('a[href$="05440581.pdf#page=15"]').count(),1);
   await closeDialogs(page);
   await page.locator("#lp-import-file").setInputFiles({name:"porto-fluvial.geojson",mimeType:"application/geo+json",buffer:Buffer.from(JSON.stringify(f))});
   await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
   assert.match(await page.locator("#aml-area-results").innerText(),/Cais dos Vapores · A pesquisa na envolvente/);
   await page.locator('#aml-export').evaluate(b=>b.click());await page.click('#lp-report-generate');await pdf.waitFor();
   assert.match(await pdf.innerText(),/Cais dos Vapores · A pesquisa na envolvente/);
   assert.equal(await pdf.locator(".lp-montijo-reference").count(),0);
   assert.equal(await page.locator(".lp-montijo-outline").count(),0);
   await closeDialogs(page);
   inside=false;
   await select({...sample,pt:[-8.9753375,38.70386]});
   assert.doesNotMatch(await point.innerText(),/Cais dos Vapores|área portuária da APL/);
 }finally{
   await page.unroute(identify);await page.unroute(zones);await page.unroute(apl);await page.unroute(culture);await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});
 }
}

async function verifyLouresAccess({page,select,state}){
  const sample=fixtures.find(f=>f.municipio==='loures');
  const route='**/PDM_Ordenamento_2023_WMS/MapServer/61/query?*';
  const notice=/O serviço pediu autenticação/;
  try{
    let blockedCalls=0;
    await page.route(route,r=>{blockedCalls++;return r.fulfill({headers:cors,json:{error:{code:499,message:'Token Required'}}});});
    const retry=scope=>scope.getByRole('button',{name:'Repetir só as consultas em falta'});
    await select(sample);
    const gaps=page.locator('#lp-pq-findings .lp-gaps');
    assert.match(await gaps.innerText(),notice);
    assert.equal(await retry(page.locator('#lp-point-quick')).count(),0);
    assert(await gaps.locator('a[href^="https://www.cm-loures.pt/"]').count());
    await preview(page);
    const pdf=page.locator('#lp-preview-content');
    assert.match(await pdf.innerText(),notice);
    assert.doesNotMatch(await pdf.innerText(),/7[ .\u202f]?666,67|6[ .\u202f]?279,32/);
    await closeDialogs(page);
    state.renFeature={...feature(sample),geometry:null};
    await page.locator('#lp-import-file').setInputFiles({name:'loures.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(sample)))});
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    assert.match(await page.locator('#aml-area-results').innerText(),notice);
    const area=page.locator('#aml-area-results'),beforeRetry=blockedCalls;
    const coverage=area.locator('.lp-coverage');
    if(!await coverage.evaluate(el=>el.open))await coverage.locator(':scope > summary').click();
    await coverage.getByText('Como foi medida a área',{exact:true}).click();
    delete state.renFeature;
    await retry(area).click();
    await area.locator('.lp-area-split').waitFor();
    assert.equal(blockedCalls,beforeRetry);
    assert(await coverage.evaluate(el=>el.open));
    assert(await coverage.locator('details').filter({hasText:'Como foi medida a área'}).last().evaluate(el=>el.open));
    assert.match(await area.innerText(),notice);
    assert.equal(await retry(area).count(),0);
    await page.locator('#aml-export').evaluate(b=>b.click());await page.click('#lp-report-generate');await pdf.waitFor();
    assert.match(await pdf.innerText(),notice);
  }finally{delete state.renFeature;await page.unroute(route);await closeDialogs(page);await page.reload({waitUntil:'domcontentloaded'});}
  await select(sample);
  assert.doesNotMatch(await page.locator('#lp-pq-findings').innerText(),notice);
}

async function verifyHistoricalLibrary({page}){
  await page.locator('#lp-open-library').click();
  const library=page.locator('#lp-library-main'),audit=library.locator('.lp-library-audit');
  const city=library.getByRole('combobox',{name:'Concelho',exact:true});
  await city.selectOption({label:'Montijo'});
  await audit.locator('summary').first().click();
  const values=()=>audit.locator('.lp-doc-breakdown b').allTextContents();
  const access=async expected=>{
    await audit.locator('.lp-access-summary b').first().waitFor();
    assert.deepEqual(await audit.locator('.lp-access-summary b').allTextContents(),expected);
  };
  assert.deepEqual(await values(),['16','88','6']);
  assert.match(await audit.locator('summary').first().innerText(),/110 referências/);
  await city.selectOption({label:'Lisboa'});
  await access(['1','392','3']);
  assert.deepEqual(await values(),['63','396','130']);
  const publicationSearch=library.getByRole('searchbox',{name:'Pesquisar documentos'});
  const scopeFilter=library.getByRole('combobox',{name:'Estado documental'});
  await publicationSearch.fill('241/CM/2014');
  const suggestions=library.locator('.lp-library-alternatives');
  assert.equal(await suggestions.locator('button').count(),1);
  assert.match(await suggestions.innerText(),/5 por validar/);
  await suggestions.locator('button').click();
  assert.equal(await scopeFilter.inputValue(),'por_validar');
  assert.equal(await city.inputValue(),'lisboa');
  assert.equal(await publicationSearch.inputValue(),'241/CM/2014');
  assert.equal(await library.locator('a[href*="am-lisboa.pt/documentos/"]').count(),5);
  assert.match(await library.innerText(),/versão da Assembleia pode diferir/);
  await publicationSearch.fill('regulamento PDM pp e pu eficazes');
  const annex=library.locator('article').filter({hasText:'ANEXO I Regulamento PDM pp e pu eficazes'});
  assert.match(await annex.innerText(),/Acesso recusado ao teste automático/);
  assert.equal(await annex.getByRole('link',{name:/Tentar abrir na fonte/}).count(),1);
  await scopeFilter.selectOption("publicacao_confirmada");
  await city.selectOption({label:'Sesimbra'});
  assert.deepEqual(await values(),['39','128','3']);
  await publicationSearch.fill('96/2021');
  const north=library.locator('article').filter({hasText:'Declaração 96/2021'});
  assert.equal(await north.locator('a[href*="/0050200565.pdf#page=61"]').count(),1);
  assert.equal(await north.locator('a[href*="/5107/"]').count(),1);
  await publicationSearch.fill('1146/2010');
  assert.match(await library.innerText(),/006A/);
  await city.selectOption({label:'Lisboa'});
  await publicationSearch.fill('14147/2020');
  await library.locator('a[href$="14147-2020-143067687"]').waitFor();
  await publicationSearch.fill('7341/2025');
  assert.equal(await library.locator('a[href$="7341-2025-911479270"]').count(),0);
  await publicationSearch.fill('improvável-314159');
  assert.deepEqual(await values(),['63','396','130']);
  await city.selectOption({label:'Cascais'});
  await publicationSearch.fill('Talaíde P03');
  await library.getByText('Consultar parcelas de Talaíde').click();
  const parcel=library.getByLabel('Parcela no plano de Talaíde');
  const summary=library.locator('article').filter({has:page.locator('select[aria-label="Parcela no plano de Talaíde"]')});
  await parcel.selectOption('P03');
  assert.match(await summary.innerText(),/25 próprios \+ 232 da P02 = 257/);
  await parcel.selectOption('P02');
  assert.match(await summary.innerText(),/232 a assegurar na P03/);
  assert.doesNotMatch(await summary.innerText(),/camas|257 previstos/);
  await parcel.selectOption('P01');
  assert.match(await summary.innerText(),/120 unidades de alojamento e 260 camas/);
  assert.match(await summary.innerText(),/excede a impermeabilização/);
  assert.equal(await summary.locator('a[href$="0029200316.pdf#page=23"]').count(),1);
  await publicationSearch.fill('');
  await city.selectOption({label:'Seixal'});
  assert.deepEqual(await values(),['40','238','10']);
  await publicationSearch.fill('Arrentela lote 4');
  await library.getByText('Consultar lotes · planta de 1992').click();
  const choice=library.getByLabel('Lote na planta de Arrentela');
  const historic=library.locator('article').filter({has:page.locator('select[aria-label="Lote na planta de Arrentela"]')});
  await choice.selectOption('4');
  assert.match(await historic.innerText(),/937,50 m².*Comércio · 187,50 m²/);
  await choice.selectOption('8');
  assert.match(await historic.innerText(),/Estacionamento · 187,50 m²/);
  await choice.selectOption('9');
  assert.match(await historic.innerText(),/Habitação · leitura incerta/);
  assert.doesNotMatch(await historic.innerText(),/937,50|875,00|Estacionamento ·/);
  await publicationSearch.fill('');
  await city.selectOption({label:'Setúbal'});
  assert.deepEqual(await values(),['35','287','7']);
  await library.getByRole('searchbox',{name:'Pesquisar documentos'}).fill('23810');
  await library.locator('a[href$="888-2026-1182082156"]').waitFor();
  await city.selectOption({value:''});
  // O inventário auditado inclui as fontes novas. Os casos municipais mantêm valores explícitos.
  const totals=(await read("docs/estado-aml.md")).toString("utf8").split(/\r?\n/)
    .filter(s=>s.startsWith("| **AML** |")).map(s=>s.split("|").slice(2,-1).map(v=>v.trim()));
  assert.equal(totals.length,2);
  assert.deepEqual(await values(),totals[0].slice(1,4));
  await access(totals[1].slice(1));
  const query=library.getByRole('searchbox',{name:'Pesquisar documentos'});
  await city.selectOption({label:'Amadora'});
  assert.deepEqual(await values(),['15','98','3']);
  await access(['88','10']);
  await query.fill('Alto da Mira');
  const plan=library.locator('article').filter({hasText:'Alto da Mira'});
  assert.equal(await plan.count(),2);
  await scopeFilter.selectOption("all");
  assert.equal(await plan.count(),6);
  assert.equal(await plan.locator('a[href$="0483404838.pdf#page=5"]').count(),1);
  await scopeFilter.selectOption("publicacao_confirmada");
  await query.fill('São Brás lote 3');
  const edital=plan.filter({hasText:'Edital 1/2010'});
  await edital.locator('summary').click();
  assert.equal(await edital.locator('.lp-doc-lot').count(),4);
  assert.match(await edital.locator('.lp-doc-lot').nth(2).innerText(),/Lote 3 · 1252,12 m²\s+Construção final 145,35 m² · 1 piso\s+1 fogo · 3 lugares interiores/);
  assert.match(await edital.innerText(),/0,30 m²/);
  assert.equal(await edital.locator('a[href$="edital_1_2010.pdf#page=2"]').count(),1);
  await scopeFilter.selectOption("all");
  await query.fill('Brandoa quarteirão 17');
  assert.equal(await library.locator('article').filter({hasText:'Brandoa · quarteirão 17'}).count(),3);
  await scopeFilter.selectOption("publicacao_confirmada");
  await city.selectOption({label:'Mafra'});
  await query.fill('Ribeira de Ilhas');
  const ri=library.locator('article').filter({hasText:'PP Ribeira de Ilhas'});
  assert.equal(await ri.count(),2);
  assert.equal(await ri.locator('a[href*="cmmafra/uploads/document/"]').count(),5);
  await city.selectOption({label:'Palmela'});
  await query.fill('PDM 2026');
  const sheets=library.getByRole('link',{name:'Abrir planta municipal'});
  const addresses=await sheets.evaluateAll(nodes=>nodes.map(a=>a.href).sort());
  assert.equal(addresses.length,18);
  for(const [i,url] of addresses.entries()){
    assert.ok(url.startsWith('https://www.cm-palmela.pt/cmpalmela/uploads/writer_file/document/'+(23928+i)+'/'));
    assert.ok(url.endsWith('.pdf')&&url.includes(i%2?'_b_':'_a_'));
  }
  assert.equal(await library.locator('a[href*="ssaigt.dgterritorio.pt/i/"]').count(),0);
  assert.equal(await library.getByRole('link',{name:'Aviso no Diário da República'}).count(),18);
  await city.selectOption({label:'Loures'});
  await library.getByRole('combobox',{name:'Estado documental'}).selectOption('por_validar');
  for(const [name,file] of [['Quinta de Santa Maria','TR_UEQtaStaMaria.pdf'],['Estudo Urbanístico de Tocadelos','PDF20200331213924142.pdf']]){
    await query.fill(name);
    assert.equal(await library.locator('a[href^="https://www.cm-loures.pt/media/"][href$="'+file+'"]').count(),1);
  }
  await city.selectOption({label:'Oeiras'});
  assert.deepEqual(await values(),['41','36','13']);
  await scopeFilter.selectOption("publicacao_confirmada");
  for(const [name,file] of [['Antas Sul','0025900259.pdf'],['Valejas Poente','0030800308.pdf']]){
    await query.fill(name);
    assert.equal(await library.locator('a[href$="'+file+'"]').count(),1);
    assert.match(await library.innerText(),/aviso não inclui a planta/);
  }
  await scopeFilter.selectOption('por_validar');
  await query.fill('Quinta da Fonte');
  const carnaxide=library.locator('article').filter({hasText:'1.ª alteração'});
  assert.equal(await carnaxide.count(),1);
  assert.match(await carnaxide.locator('strong').innerText(),/Carnaxide/);
  assert.equal(await carnaxide.locator('a[href$="11092-2013-3136696"]').count(),1);
  await query.fill('Norte de Oeiras');
  assert.equal(await library.locator('a[href$="DECL%2022_5_91.pdf"]').count(),1);
  const scope=library.getByRole('combobox',{name:'Estado documental'});
  for(const [name,act] of [['Espargal','18834-2023-222239387'],['Moinho das Antas','3589-2026-1051479636']]){
    await query.fill(name);
    await scope.selectOption('por_validar');
    assert.equal(await library.locator('article strong').filter({hasText:'PP '+name}).count(),0);
    await scope.selectOption('archive');
    assert.equal(await library.locator('a[href$="'+act+'"]').filter({hasText:'Ver revogação'}).count(),1);
    await scope.selectOption('publicacao_confirmada');
    assert.ok(await library.locator('article').filter({hasText:'UE '+name}).count()>=1);
  }
  await city.selectOption({label:'Lisboa'});
  await query.fill('EXPO 98');
  for(const file of ['0037500380','0039200393'])assert.equal(await library.locator('a[href$="'+file+'.pdf"]').count(),1);
  await page.locator('#lp-library-inv-tab').click();
  const search=page.getByRole('searchbox',{name:'Pesquisar registos'});
  const result=page.locator('#lp-library-main .lp-library-entry');
  await search.fill('odivelas arroja 1/77');
  assert.equal(await result.count(),1);
  assert.match(await result.innerText(),/1\/1977 - Arroja/);
  await result.locator('summary').filter({hasText:'lotes históricos'}).click();
  const text=normalize(await result.innerText());
  assert.match(text,/dados de arquivo.*lote 1 · 8 fogos · r\/c \+ 3.*923,40 m².*238,00 m²/);
  assert.match(text,/lote 4 · 7 fogos · cave \+ r\/c \+ 2.*887,50 m².*245,70 m².*t2 na cave/);
  for(const id of [7590,7591])assert.equal(await result.locator('a[href*="/file/'+id+'/"]').count(),1);
  await search.fill('1/1977 arroja');
  assert.equal(await result.filter({hasText:'Consultar lotes históricos'}).count(),1);
  await search.fill('arroja 1/77 lote 2');
  assert.equal(await result.filter({hasText:'Consultar lotes históricos'}).count(),0);
  const before=await page.locator('#lp-lot-number').inputValue();
  await search.fill('Palmela alvará 209 lote 045');
  const picker=library.getByLabel('Lote do alvará 209');
  assert.equal(await picker.inputValue(),'45');
  const record=library.locator('article').filter({has:page.getByLabel('Lote do alvará 209')});
  assert.match(await record.innerText(),/Consulta documental[\s\S]*10 fogos[\s\S]*9 lugares de estacionamento em cave/);
  assert.equal(await record.locator('a[href$="alvara_209_alt1.pdf#page=5"]').count(),1);
  await picker.selectOption('66');
  assert.match(await record.innerText(),/Fogos por confirmar/);
  assert.doesNotMatch(await record.innerText(),/9 lugares de estacionamento/);
  await search.fill('209 lote 70-A');
  assert.equal(await picker.inputValue(),'');
  await search.fill('209 lote 50 A');
  assert.equal(await picker.inputValue(),'');
  assert.match(await record.innerText(),/sem ficha individual/);
  await search.fill('209 lote 23');
  assert.match(await record.innerText(),/322 m² a habitação/);
  assert.equal(await page.locator('#lp-lot-number').inputValue(),before);
  await search.fill('alvará 2090 lote 23');
  assert.equal(await picker.count(),0);
  await search.fill('odivelas casAl do Marco 2/DPU/2005');
  assert.equal(await result.count(),1);
  assert.equal(await result.locator('.lp-history-lot').count(),0);
  await page.locator('#lp-close-library').click();
}

async function verifyStreet({page,select}){
  const sample={...fixtures.find(f=>f.municipio==='setubal'),sourceDate:'2026-09-30'};
  for(const failure of [false,true]){
    await select(sample,failure);
    await page.locator('#lp-pq-pdf').click();
    const host=page.locator('#lp-report-context-inputs');
    if(failure){
      assert(await host.isHidden());
      await closeDialogs(page);
      continue;
    }
    const result=host.locator('#lp-context-live'),confirm=host.locator('#lp-context-verified');
    assert(await host.isVisible());
    assert.match(await host.innerText(),/Média de pisos/);
    await host.locator('#lp-context-meanHeight').fill('3.5');
    await host.locator('#lp-context-maxHeight').fill('4');
    await confirm.check();
    assert.match(await result.innerText(),/10,5 m/);
    await page.locator('#lp-storeys summary').click();
    await page.locator('#lp-floor-cap').fill('4');
    const live=page.locator('#lp-floor-live');
    assert.match(await live.innerText(),/4 × 3 m ≈ 12 m.*Ultrapassa.*10,5 m/);
    await host.locator('#lp-context-meanHeight').fill('4');
    assert.doesNotMatch(await live.innerText(),/Ultrapassa/);
    await confirm.check();
    assert.doesNotMatch(await live.innerText(),/Ultrapassa/);
    await page.locator('#lp-floor-cap').fill('');
    await host.getByText('Usar levantamento de fachadas').click();
    assert.equal(await host.locator('#lp-context-meanHeight').inputValue(),'');
    assert.equal(await result.innerText(),'');
    await host.locator('#lp-context-meanHeight').fill('11.5');
    await host.locator('#lp-context-maxHeight').fill('13');
    assert.equal(await result.innerText(),'');
    await confirm.check();
    assert.match(await result.innerText(),/11,5 m/);
    await host.locator('#lp-context-maxHeight').fill('10');
    assert.equal(await result.innerText(),'');
    await confirm.check();
    assert.match(await result.innerText(),/10 m/);
    assert.equal(await page.locator('#lp-height-budget,#lp-ground-step,#lp-floor-step').count(),0);
    await page.locator('#lp-report-use').selectOption({label:'Comércio / serviços'});
    assert(await host.isHidden());
    assert(await confirm.isDisabled());
    await page.locator('#lp-report-use').selectOption({label:'Habitação'});
    assert(!await confirm.isChecked());
    await confirm.check();
    await page.getByText('Simulação aritmética (opcional)',{exact:true}).click();
    await page.locator('#lp-report-imp').fill('40');
    await page.locator('#lp-report-ref').fill('Simulação com altura de referência');
    await page.locator('#lp-report-confirm').check();
    await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor({state:'visible',timeout:6000});
    const report=normalize(await page.locator('#lp-preview-content').innerText());
    assert.match(report,/altura de fachada — cenario pela envolvente 10 m/);
    assert.doesNotMatch(report,/estimativa fisica/);
    await closeDialogs(page);
  }
}

async function verifyStoreys({page,select}) {
  await select(fixtures.find(f=>f.municipio==='setubal'),true);
  await page.locator('#lp-pq-pdf').click();
  await page.locator('#lp-storeys summary').click();
  const fill=(id,v)=>page.locator('#lp-'+id).fill(String(v));
  const live=page.locator('#lp-floor-live'),read=async()=>normalize(await live.innerText());
  await fill('report-area',1699.03);
  await fill('floor-cap',4);
  await fill('report-area',1000.02);
  await fill('footprint-test',70);
  await fill('top-area',700.014);
  assert.match(await read(),/2800,056 m²/);
  await fill('top-area',700.015);
  assert.doesNotMatch(await read(),/abc potencial/);
  await fill('top-area','');
  await fill('report-area',1699.03);
  await fill('footprint-area',600);
  assert.match(await read(),/abc potencial · 4 pisos · 2400 m²/);
  assert.match(await read(),/600 m² × 4 = 2400 m²/);
  const save=page.locator('#lp-compare-save'),compare=page.locator('#lp-compare-live');
  await save.click();
  await fill('top-area',400);
  assert.match(await read(),/600 m² × 3 \+ 400 m² = 2200 m²/);
  assert.match(await compare.innerText(),/−200 m² de ABC/);
  await fill('floor-cap',1);
  assert.match(await read(),/pelo menos dois pisos/);
  assert.equal(await compare.innerText(),'');
  await fill('floor-cap',4);
  await fill('top-area',601);
  assert.doesNotMatch(await read(),/abc potencial/);
  await fill('top-area','');
  await fill('report-area',500);
  assert.match(await read(),/caber na area do terreno/);
  await fill('report-area',1200);
  assert.equal(await page.locator('#lp-footprint-test').inputValue(),'50');
  assert.equal(await compare.innerText(),'');
  await fill('floor-cap','');
  await fill('footprint-area','');
  assert.equal(await page.locator('#lp-footprint-test').inputValue(),'');
  await fill('report-area',500);
  await fill('floor-cap',4);
  await fill('footprint-test',40);
  assert.match(await read(),/4 pisos · 800 m²/);
  assert.equal(await page.locator('#lp-footprint-area').inputValue(),'200');
  assert.match(await read(),/4 × 3 m ≈ 12 m/);
  await page.locator('#lp-caves summary').click();
  await fill('cave-percent',60);
  await save.click();
  await fill('cave-percent',70);
  await fill('floor-cap',2);
  assert.match(await read(),/2 pisos · 400 m²/);
  await fill('floor-cap','');
  assert.match(await read(),/numero inteiro positivo/);
  await fill('floor-cap',3);
  assert.match(await read(),/3 pisos · 600 m²/);
  assert.match(await compare.innerText(),/−200 m² de ABC/);
  assert.match(await compare.innerText(),/300 m² → 10 \/ 8 \/ 7[\s\S]*350 m² → 11 \/ 10 \/ 8/);
  await page.getByText('Simulação aritmética (opcional)',{exact:true}).click();
  await fill('report-ius',0.9);
  await fill('report-imp',40);
  await fill('report-ref','Hipótese de ensaio');
  await page.locator('#lp-report-confirm').check();
  await fill('report-ius',2);
  assert.match(await read(),/600 m² de abc potencial · limite pela implantacao/);
  await fill('top-area',175);
  await fill('report-cap',450);
  assert.match(await read(),/ultimo piso nao cabe/);
  await fill('report-cap',525);
  assert.match(await read(),/525 m² de abc potencial/);
  await fill('report-cap','');
  await fill('report-imp',30);
  assert.match(await read(),/ultimo piso nao cabe/);
  assert.equal(await compare.innerText(),"");
  await page.click('#lp-report-generate');
  assert.match(await page.innerText('#lp-report-error'),/último piso não cabe/);
  await fill('top-area','');await fill('report-imp',40);
  await fill('report-cap',550);
  assert.match(await read(),/550 m² de abc potencial · limite pelo teto absoluto/);
  assert.match(await compare.innerText(),/Mesma ABC potencial/);
  await fill('report-cap',900);
  assert.match(await compare.innerText(),/−200 m² de ABC potencial/);
  await fill('report-ius',1.3);
  assert.match(await compare.innerText(),/−50 m² de ABC potencial/);
  await fill('report-ius','');
  await fill('report-imp',30);
  assert.match(await compare.innerText(),/−150 m² de ABC potencial/);
  await fill('report-imp',40);
  await fill('report-ius',.9);
  assert.match(await read(),/450 m² de abc potencial · limite pelo indice/);
  assert.match(await page.innerText('#lp-limits-live'),/450 m²/);
  const expected=await read();
  assert.match(expected,/superior em 150 m² ao calculo por indice/);
  await page.locator('#lp-report-generate').click();
  const preview=page.locator('#lp-preview-content');
  await preview.waitFor({state:'visible',timeout:6000});
  const text=normalize(await preview.innerText());
  assert(text.includes(expected));
  assert.match(await preview.locator('.lp-abc-comparison').innerText(),/Mesma ABC potencial[\s\S]*800 m² · limitada a 450 m²[\s\S]*600 m² · limitada a 450 m²/);
  assert.match(await preview.locator('.lp-abc-comparison').innerText(),/Lugares por cave · 30 \/ 35 \/ 40/);
  assert.match(text,/construcao por indice 450 m² teto absoluto 900 m² implantacao por percentagem 200 m² referencia indicada hipotese de ensaio/);
  await page.emulateMedia({media:'print'});
  assert(normalize(await page.locator('#aml-print').innerText()).includes(expected));
  await page.pdf({path:path.join(output,'pisos-simulado.pdf'),preferCSSPageSize:true,printBackground:true});
  await page.emulateMedia({media:'screen'});
  await page.click('#lp-preview-edit');
  await fill('report-area',700);await fill('report-imp',35);
  await fill('top-area',245);await fill('report-ius',2);
  assert.match(await read(),/735 m² de abc potencial/);
  await closeDialogs(page);
  await page.locator('#lp-pq-pdf').click();
  assert.equal(await live.textContent(),'');
  assert.equal(await compare.innerText(),'');
  await closeDialogs(page);
}

async function verifyLisbonParking({page,select}) {
  const sample=fixtures.find(f=>f.municipio==='lisboa'),form=page.locator('#lp-report-parking');
  const live=form.locator('#lp-park-live'),operation=page.locator('#lp-report-operation');
  const fill=async(id,value)=>form.locator('#lp-park-'+id).fill(String(value));
  const open=async f=>{
    await select(f);
    await page.locator('#lp-pq-pdf').click();
    await form.locator(':scope > summary').click();
  };
  await open(sample);
  assert(await form.locator('#lp-park-set').isHidden());
  assert(await form.locator('#lp-park-public').isHidden());
  const type=form.locator('#lp-lx-type');
  await page.locator('#lp-report-dwellings').evaluate(el=>{
    el.value='301';el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  assert.match(await live.innerText(),/necessário estudo de impacte/);
  await page.locator('#lp-report-dwellings').evaluate(el=>{
    el.value='';el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await type.selectOption('moradia');
  await fill('h0',2);await fill('h1',1);
  assert(await form.locator('#lp-park-l0').isHidden());
  assert.equal(await form.locator('#lp-park-l0').isDisabled(),true);
  assert.match(await live.innerText(),/4 lugares privados · mínimo de referência/);
  await operation.selectOption({label:'Loteamento'});
  await fill('sp',150);
  assert.match(await live.innerText(),/insuficiente/);
  await fill('sp',420);
  assert.match(await live.innerText(),/Uso público/);
  await page.locator('#lp-report-generate').click();
  await page.locator('#lp-report-preview').waitFor();
  const housePdf=await page.locator('#lp-preview-content .lp-r-parking').innerText();
  assert.match(housePdf,/4 lugares privados · mínimo de referência/);
  assert.doesNotMatch(housePdf,/T0–T2|Coletiva · abaixo/);
  await closeDialogs(page);
  await open(sample);
  assert.equal(await type.inputValue(),'coletiva');
  assert(await form.locator('#lp-park-h0').isDisabled());
  assert(await form.locator('#lp-park-h0').isHidden());
  await operation.selectOption({label:'Loteamento'});
  await fill('l0',10);await fill('sp',1000);await fill('p2',7);await fill('p3',5);
  assert.match(await live.innerText(),/Nenhuma zona satisfaz simultaneamente/);
  await fill('p2',10);
  assert.match(await live.innerText(),/em número em C, D/);
  await closeDialogs(page);
  await open(sample);
  await fill('p0',3);
  await fill('p1',2);
  await page.locator('#lp-report-area').fill('300');
  await page.locator('#lp-caves summary').click();
  const floor=page.locator('#lp-cave-percent');
  await page.locator('#lp-report-area').fill('50');
  assert.match(await live.innerText(),/Área total do terreno de 50 m²/);
  assert.doesNotMatch(await live.innerText(),/Fogos por estacionamento/);
  await page.locator('#lp-report-area').fill('2734.375');
  await floor.fill('44.8');await fill('p0',49);
  assert.equal(await live.locator('.lp-cave-conflict').count(),0);
  await fill('p0',3);await page.locator('#lp-report-area').fill('300');
  await floor.fill('24.99');
  assert.match(await live.innerText(),/3 lugares requerem 75 m² a 25 m²/);
  assert.doesNotMatch(await live.innerText(),/Fogos por estacionamento/);
  await floor.fill('25');
  assert.equal(await live.locator('.lp-cave-conflict').count(),0);
  assert.match(await live.innerText(),/30 m²\/lugar → 2/);
  assert.match(await live.innerText(),/Sem tipologias indicadas/);
  await fill('l0',3);
  await fill('l2',1);
  assert.match(await live.innerText(),/1.ª cave · 3 lugares \(75 m²\)/);
  await operation.selectOption({label:'Loteamento'});
  await fill('sp',400);
  await fill('p3',1);
  const values=async host=>host.locator('.lp-lx-compare').evaluateAll(tables=>tables.map(t=>[...t.rows].slice(1).map(r=>[...r.cells].map(c=>c.textContent).join('|'))));
  const expected=[['A|4|1|0','B|4|1|0','C|5|2|0','D|5|2|0'],['A|0|1|No intervalo','B|1|2|No intervalo','C|2|3|Défice de 1','D|2|3|Défice de 1']];
  assert.deepEqual(await values(live),expected);
  const original=page.viewportSize();
  await page.setViewportSize({width:320,height:740});
  await live.scrollIntoViewIfNeeded();
  assert(await page.locator('#lp-report-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:path.join(output,'lisboa-caves-mobile.png')});
  await page.setViewportSize(original);
  await operation.selectOption({label:'Construção nova'});
  assert(await form.locator('#lp-park-p3').isDisabled());
  assert.deepEqual(await values(live),expected.slice(0,1));
  await operation.selectOption({label:'Edificação de impacte relevante / semelhante a loteamento'});
  await page.locator('#lp-report-generate').click();
  const report=page.locator('#lp-preview-content .lp-r-parking');
  await report.waitFor({state:'visible'});
  assert.deepEqual(await values(report),expected);
  await page.emulateMedia({media:'print'});
  assert.deepEqual(await values(page.locator('#aml-print .lp-r-parking')),expected);
  await page.pdf({path:path.join(output,'lisboa-caves-simulado.pdf'),preferCSSPageSize:true,printBackground:true});
  await page.emulateMedia({media:'screen'});
  await closeDialogs(page);
  await open({...sample,designation:'Espaço Verde de Recreio e Produção',row:{...sample.row,categoria:'Espaço Verde'}});
  await fill('p0',30);
  assert.match(await live.innerText(),/Comparação de capacidade suspensa/);
  assert.deepEqual(await values(live),[]);
  await closeDialogs(page);
}

async function verifyMixComparison({page,select}){
 const save=page.locator('#lp-save-mix'),live=page.locator('#lp-park-live .lp-mix-diff');
 for(const city of ['lisboa','setubal','cascais']){
   const sample={...fixtures.find(f=>f.municipio===city)};
   if(city==="cascais")sample.pt=[-9.32785,38.71106];
   await select(sample);
   await page.locator('#lp-pq-pdf').click();
   await page.locator('#lp-report-area').fill('900');
   await page.locator('#lp-report-parking > summary').click();
   assert(await save.isHidden());
   const key=city==="lisboa"?"l":city==="cascais"?"c":"t";
   const field=n=>page.locator("#lp-park-"+key+n);
   await field(0).fill("10");
   await save.click();
   assert.equal(await live.count(),0);
   await field(0).fill("6");
   await field(1).fill("4");
   const base=await live.locator("tr").nth(2).locator("td").allTextContents();
   assert.deepEqual(base.slice(1),city==="lisboa"?["7","9","+2"]:city==="cascais"?["10","14","+4"]:["10","12","+2"]);
   assert.deepEqual(await live.locator("tr").nth(1).locator("td").allTextContents(),["Fogos","10","10","0"]);
   if(city==="cascais"){
     await field(3).fill("1");assert.equal(await live.count(),0);
     await field(3).fill("");
   }
   const data=await live.innerText();
   await page.click('#lp-report-generate');
   const printed=page.locator('#lp-preview-content .lp-mix-diff');
   await printed.waitFor({state:"visible"});
   assert.equal(normalize(await printed.innerText()),normalize(data));
   await closeDialogs(page);
   await page.locator('#lp-pq-pdf').click();
   assert.equal(await live.count(),0);
   await closeDialogs(page);
 }
}

async function verifyCaveDemand({page,select}){
  for(const city of ['lisboa','setubal']){
    const sample={...fixtures.find(f=>f.municipio===city)};
    if(city==='setubal')sample.sourceDate='2026-09-30';
    await select(sample);
    await page.locator('#lp-pq-pdf').click();
    await page.locator('#lp-report-area').fill('300');
    await page.locator('#lp-caves summary').click();
    await page.locator('#lp-cave-percent').fill('50');
    await page.locator('#lp-report-parking > summary').click();
    const lx=city==='lisboa',mix=page.locator(lx?'#lp-park-l0':'#lp-park-t0');
    await mix.fill('10');
    const live=page.locator('#lp-park-live .lp-cave-demand');
    const values=host=>host.locator('tr').nth(1).locator('td').allTextContents();
    assert.deepEqual(await values(live),lx?['2 caves','2 caves','−1']:['2 caves','−2','−4']);
    await page.locator('#lp-park-p2').fill('5');
    assert.deepEqual(await values(live),lx?['1 cave','1 cave','1 cave']:['1 cave','2 caves','2 caves']);
    await page.locator('#lp-park-p0').fill('1');assert.equal(await live.count(),0);
    await page.locator('#lp-park-p0').fill('');
    await page.locator('#lp-park-p2').fill('');
    const before=await values(live);
    const size=page.viewportSize();
    await page.setViewportSize({width:320,height:710});
    assert(await page.locator('#lp-report-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.setViewportSize(size);
    await page.locator('#lp-report-generate').click();
    const report=page.locator('#lp-preview-content');await report.waitFor();
    assert.deepEqual(await values(report.locator('.lp-cave-demand')),before);
    await closeDialogs(page);
  }
}

async function verifyParking({page,select}) {
  const H3={...fixtures.find(f=>f.municipio==='sesimbra'),designation:'Espaços H3'};
  await select(H3);
  await preview(page);
  assert.match(normalize(await page.locator('#lp-preview-content .lp-r-parking').innerText()),/1,5 lugares.*0,5 lugares por fogo, incluidos no total/);
  assert.equal(await page.locator('#lp-pq-findings a[href$="edital_35_pdm.pdf"],#lp-preview-content a[href$="edital_35_pdm.pdf"]').count(),0);
  await closeDialogs(page);
  // Synthetic positive control, distinct from the original point and its cartographic date.
  const sample={...fixtures.find(f=>f.municipio==='setubal'),sourceDate:'2026-09-30'};
  const table=page.locator('#lp-preview-content .lp-r-parking');
  for(const failure of [false,true]){
    await select(sample,failure);
    await page.locator('#lp-pq-pdf').click();
    const form=page.locator('#lp-report-parking');
    await form.locator(':scope > summary').click();
    for (const [id,n] of Object.entries({t0:2,t1:4,t2:1,p0:6,p1:4,p3:2}))await form.locator('#lp-park-'+id).fill(String(n));
    assert.equal(await page.locator('#lp-report-dwellings').inputValue(),'7');
    const live=form.locator('#lp-park-live'),read=async()=>normalize(await live.innerText());
    assert.match(await read(),/lugares de base 10 acrescimo publico 2/);
    if(failure){
      assert.match(await read(),/comparacao de capacidade suspensa/);
      assert.doesNotMatch(await read(),/fogos por grupo|defice de base|cobre a procura/);
    }else{
      const original=page.viewportSize();
      await page.setViewportSize({width:320,height:680});
      assert(await page.locator('#lp-report-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'A comparação excede a largura da ficha');
      await live.locator('table').last().scrollIntoViewIfNeeded();
      await page.screenshot({path:path.join(output,'setubal-caves-mobile.png')});
      await page.setViewportSize(original);
      assert.match(await read(),/segunda cave cobre o defice de base/);
      await form.locator('#lp-park-p3').fill('1');
      assert.match(await read(),/publica continua em defice.*t2 e t3 3 3/);
      await form.locator('#lp-park-p3').fill('');
      assert.doesNotMatch(await read(),/fogos por grupo/);
      await form.locator('#lp-park-p3').fill('2');
      await page.getByText('Programa pretendido (opcional)',{exact:true}).click();
      await page.locator('#lp-report-dwellings').fill('8');
      assert.match(await read(),/soma das tipologias difere/);
      assert.doesNotMatch(await read(),/fogos por grupo/);
      await page.locator('#lp-report-dwellings').fill('');
      assert.equal(await page.locator('#lp-report-dwellings').inputValue(),'7');
      await form.locator('#lp-park-p0').fill('');
      assert.match(await read(),/primeira cave/);
      await form.locator('#lp-park-p0').fill('6');
      await page.locator('#lp-report-area').fill('300');
      await page.locator('#lp-caves summary').click();
      const floor=page.locator('#lp-cave-percent');
      await page.locator('#lp-report-area').fill('703.125');
      await floor.fill('89.6');await form.locator('#lp-park-p0').fill('21');
      assert.equal(await live.locator('.lp-cave-conflict').count(),0);
      assert.equal(await page.locator('#lp-cave-results td').first().innerText(),'21');
      await page.locator('#lp-report-area').fill('703.124');
      assert.match(await read(),/inferior a 630 m²/);
      await page.locator('#lp-report-area').fill('300');
      await form.locator('#lp-park-p0').fill('6');
      await floor.fill('50');
      // Soma suficiente para 10 lugares, mas falta área no piso onde se declararam 6.
      assert.match(await read(),/6 lugares requerem 180 m² a 30 m².*150 m²/);
      assert.doesNotMatch(await read(),/fogos por grupo|cobre o defice|cobre a procura/);
      await form.locator('#lp-park-p2').fill('20');
      assert.doesNotMatch(await read(),/fogos por grupo/);
      await form.locator('#lp-park-p2').fill('');
      await form.locator('#lp-park-p0').fill('4');
      await form.locator('#lp-park-p1').fill('6');
      assert.match(await read(),/2.ª cave · 6 lugares requerem.*oferta declarada uma cave/);
      assert.doesNotMatch(await read(),/duas caves|segunda cave cobre/);
      await form.locator('#lp-park-p0').fill('6');
      await form.locator('#lp-park-p1').fill('4');
      await floor.fill('60');
      assert.match(await read(),/35 m²\/lugar → 5 · 40 m²\/lugar → 4.*segunda cave cobre/);
      assert.equal(await live.locator('.lp-cave-conflict').count(),0);
    }
    const before=await read();
    await page.locator('#lp-report-generate').click();
    await table.waitFor({state:'visible',timeout:6000});
    const text=normalize(await table.innerText());
    assert.match(text,/t2 e t3 1,5 lugares/);
    assert.match(text,/programa · 7 fogos/);
    assert(text.includes(before),'A comparação mudou entre a edição e o relatório');
    assert.match(text,/lugares de base 10 acrescimo publico 2 total aritmetico 12/);
    assert(await table.locator('a[href*="15851-2025-922535813"]').count());
    if(failure){
      assert.match(text,/comparacao de capacidade suspensa/);
      assert.doesNotMatch(text,/fogos por grupo|defice de base/);
    }else{
      assert.match(text,/uma cave duas caves.*area minima em cave 180 m² 300 m².*defice de base 4 lugares 0 lugares/);
      assert.match(text,/fogos por grupo.*t2 e t3 4 6/);
      await page.emulateMedia({media:'print'});
      const printed=page.locator('#aml-print .lp-r-parking');
      assert(await printed.isVisible());
      assert.equal(normalize(await printed.innerText()),text);
      await page.pdf({path:path.join(output,'aml-setubal-estacionamento-simulado.pdf'),preferCSSPageSize:true,printBackground:true});
      await page.emulateMedia({media:'screen'});
    }
    await closeDialogs(page);
  }
  await select(sample);
  await page.locator('#lp-pq-pdf').click();
  await page.locator('#lp-report-use').selectOption({label:'Comércio / serviços'});
  assert(await page.locator('#lp-report-parking').isHidden());
  await page.locator('#lp-report-generate').click();
  await table.waitFor({state:'visible',timeout:6000});
  const business=normalize(await table.innerText());
  assert.match(business,/1 lugar por 25 m²/);
  assert.doesNotMatch(business,/t2 e t3|fogos por grupo/);
  await closeDialogs(page);
  console.log('Setúbal · programa misto de 7 fogos, duas caves, falha territorial, mudança de uso e impressão validados com dados simulados.');
}

async function verifyResidual({page, state}) {
  const palmela = fixtures.find(f => f.municipio === 'palmela');
  const parcel = feature(palmela);
  const [x,y] = palmela.pt;
  const left = x + .00005 - .00000072, bottom = y + .00005 - .00000072;
  // This simulated REN crosses a corner of the parcel by approximately 0.005 m².
  const small = {type:'Feature', properties:{}, geometry:{type:'Polygon', coordinates:[[
    [left,bottom], [x+.0001,bottom], [x+.0001,y+.0001], [left,y+.0001], [left,bottom],
  ]]}};
  await page.emulateMedia({media:'screen'});
  state.fixture=palmela;
  state.failRen=false;
  const line={type:'Feature',id:93,properties:{tipologia:'Linhas de Água',serv_lei:'DIPLOMA DE TESTE'},
    geometry:{type:'MultiLineString',coordinates:[[[x-.0001,y],[x+.0001,y]]]}};
  state.renLine=line;
  await selectPoint(page,state,palmela);
  assert.match(await page.locator('#lp-point-quick').innerText(),/Contacto cartográfico com um elemento linear da REN/);
  await preview(page);
  assert.match(await page.locator('#lp-preview-content').innerText(),/Contacto cartográfico com um elemento linear da REN/);
  for(const scope of [page.locator('#lp-point-quick'),page.locator('#lp-preview-content')])
    assert.doesNotMatch(await scope.innerText(),/elementos lineares não disponíveis/);
  await closeDialogs(page);
  for (const mode of ['control','residual','linear','invalid']) {
    const residual=mode==='residual';
    state.renLine=mode==='linear'?line:mode==='invalid'?{...line,geometry:null}:null;
    state.renFeature=residual ? small : null;
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#lp-import-file').setInputFiles({
      name:'terreno-simulado.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(parcel)),
    });
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector('#aml-message').textContent));
    const results=page.locator('#aml-area-results');
    assert.equal(await results.locator('.lp-area-class').count(),1);
    const coverage=results.locator('.lp-decision details').filter({hasText:'Cobertura das consultas'}).first();
    if(mode==='invalid'||residual)assert(await coverage.evaluate(e=>e.open));
    if(!await coverage.evaluate(e=>e.open))await coverage.locator('summary').first().click();
    const decision=await results.locator('.lp-decision').innerText();
    assert.match(decision,mode==='invalid'?/Fontes incompletas\s*1/i:/Fontes incompletas\s*0/i);
    if(mode==='linear'||mode==='invalid'){
      assert.doesNotMatch(decision,/Simular parâmetros/);
      if(mode==='linear')assert.match(decision,/Contacto cartográfico com um elemento linear da REN/);
    }else if (residual) {
      assert.match(decision,/Interseção residual.*REN — área vetorial/);
      assert.doesNotMatch(decision,/Simular parâmetros/);
      assert.doesNotMatch(await results.locator('.lp-area-audit').textContent(),/REN — área vetorial/);
    } else assert.match(decision,/Simular parâmetros/);
    await page.locator('#aml-export').evaluate(b=>b.click());
    await page.locator('#lp-report-generate').click();
    await page.locator('#lp-report-preview').waitFor();
    const text=await page.locator('#lp-preview-content').innerText();
    if(mode==='linear'||mode==='invalid'){
      assert.match(text,/Viabilidade não determinada/);
      assert.doesNotMatch(text,/Cenário base pelo índice global|REN — elementos lineares · [\d,.]+ m²/);
      if(mode==='linear'){
        assert.match(text,/Contacto cartográfico com um elemento linear da REN/);
        assert.match(text,/DIPLOMA DE TESTE/);
      }else{
        assert.match(text,/Resposta parcial · REN — elementos lineares · geometria inválida/i);
        assert.match(decision,/Resposta parcial · REN — elementos lineares · geometria inválida/i);
        await closeDialogs(page);
        const requests=state.crusRequests;
        state.renLine=line;
        await results.getByRole('button',{name:'Repetir só as consultas em falta'}).click();
        await results.locator('.lp-area-split').waitFor();
        assert.equal(state.crusRequests,requests);
        assert.match(await results.innerText(),/Contacto cartográfico com um elemento linear da REN/);
        assert.doesNotMatch(await results.innerText(),/Resposta parcial · REN/);
        state.renLine=null;
      }
    }else if (residual) {
      assert.match(text,/Interseção residual.*REN — área vetorial/);
      assert.match(text,/Confirmar o limite da interseção residual/);
      assert.doesNotMatch(text,/Sem incidências identificadas|Cenário base pelo índice global/);
      assert.match(text,/Viabilidade não determinada/);
    } else assert.match(text,/Cenário base pelo índice global/);
  }
  console.log('REN simulada em Palmela. Controlo, área residual, contacto linear e geometria inválida verificados no mapa e no relatório.');
}

async function verifyGeometricCross({page,state}){
  const sample=fixtures.find(f=>f.municipio==="palmela");
  const zone=feature(sample);
  try{
    state.testZones=[zone];await page.reload({waitUntil:"domcontentloaded"});
    await page.locator("#lp-import-file").setInputFiles({name:"simulacao.geojson",mimeType:"application/geo+json",buffer:Buffer.from(JSON.stringify(zone))});
    await page.waitForFunction(()=>/Análise do terreno concluída/.test(document.querySelector("#aml-message").textContent),null,{timeout:10000});
    await page.locator("#lp-open-pdf").click();
    const fill=(id,v)=>page.fill("#lp-"+id,String(v));
    await page.click("#lp-report-geometry summary");
    await fill("geo-ref","Exemplo geométrico");await fill("geo-setback",1);
    await fill("geo-coverage",40);await fill("geo-floors",2);await page.check("#lp-geo-confirm");
    const result=page.locator("#lp-geo-live");
    assert.match(await result.innerText(),/limite geométrico/);
    await page.click("#lp-report-arithmetic summary");
    await fill("report-ius",.6);await fill("report-ref","Mesma base");await page.check("#lp-report-confirm");
    assert.match(await result.innerText(),/limite pelo índice/);
    await fill("geo-setback",3);
    assert.match(await result.innerText(),/limite pela implantação/);
    await page.click("#lp-storeys summary");
    await fill("floor-cap",3);assert.match(await result.innerText(),/diferem/);
    await fill("floor-cap",2);await fill("footprint-test",50);
    const out=page.locator("#lp-floor-live");
    assert.match(await out.innerText(),/implantação proposta superior/);
    await fill("top-area",30);assert.match(await result.innerText(),/último piso excede/);
    await fill("top-area","");
    const first=await out.locator("strong").first().innerText();
    await page.getByText("Programa pretendido (opcional)",{exact:true}).click();
    await fill("report-target",50);
    await page.click("#lp-report-generate");
    await page.waitForSelector("#lp-preview-content");
    assert.match(await page.innerText("#lp-preview-content"),/Programa por comparar/);
    await page.click("#lp-preview-edit");
    await page.check("#lp-target-above");
    await page.click("#lp-report-generate");
    const pdf=page.locator("#lp-preview-content");await pdf.waitFor({timeout:5000});
    assert((await pdf.innerText()).includes(first));
    assert.match(await pdf.innerText(),/Programa excede o cenário com afastamentos/);
    await page.click("#lp-preview-edit");
    await fill("geo-setback","");await fill("footprint-test","");
    await fill("report-imp",40);await fill("report-area",1000);
    await page.click("#lp-report-generate");
    assert.match(await page.innerText("#lp-report-error"),/Confirme a área e o perímetro/);
  }finally{delete state.testZones;await closeDialogs(page);}
}
async function verifyUrbanMix({page,state,select}){
  for(const [city,size,expected] of [
    ["vila franca de xira",4,/privados 9,5–10 se houver impacte semelhante · \+20% publicos 1,9–2/],
    ["almada",3,/interior do lote 4–5/],
    ["amadora",3,/interior do lote 7–8/],
    ["odivelas",5,/privados 10 adicionais publicos · 20% 2/],
    ["loures",4,/privados 7,5 adicionais publicos · 20% 1,5/],
    ["montijo",2,/no edificio ou parcela 3/],
    ["sintra",4,/privados 10/]
  ]){
    const sample={...fixtures.find(f=>f.municipio===city),designation:city==="vila franca de xira"?"Espaço urbanizado":"Espaço Habitacional"};
    sample.row={...sample.row,classe:"Solo Urbano",categoria:"Espaço Habitacional",situacaoPdm:"Vigente"};
    try{
      state.testZones=[feature(sample)];
      await select(sample);await page.click("#lp-pq-pdf");
      const panel=page.locator("#lp-report-parking");
      if(city==="vila franca de xira")assert.equal(await page.locator('#lp-report-use-notice a[href*="7067_iii_02_po_ar.pdf"]').count(),1);
      await panel.locator(":scope > summary").click({timeout:4000});
      const fields=panel.locator("#lp-park-urban input:enabled"),live=page.locator("#lp-park-live");
      assert.equal(await fields.count(),size,city);
      assert.doesNotMatch(await page.innerText("#lp-park-law"),/Setúbal/);
      for(const field of await fields.all())await field.fill("1");
      assert.equal(await page.inputValue("#lp-report-dwellings"),String(size));
      assert.match(normalize(await live.innerText()),expected,city);
      assert.equal(await live.locator(".lp-cave-demand").count(),0);
      await page.fill("#lp-report-area","300");await page.click("#lp-caves summary");await page.fill("#lp-cave-percent","50");
      const caves=live.locator(".lp-cave-demand");
      assert.equal(await caves.count(),1,city);
      if(city==="amadora")assert.deepEqual(await caves.locator("td").allTextContents(),["2 caves","2 caves","−1","2 caves","2 caves","−2"]);
      if(city==="vila franca de xira")assert.deepEqual(await caves.locator("td").allTextContents(),["2 caves","−1,5","−3,5","2 caves","−2","−4"]);
      await page.click("#lp-save-mix");await fields.last().fill("2");
      assert.match(normalize(await live.innerText()),/antes agora dif/);
      if(city==="sintra")assert.match(normalize(await live.innerText()),/art. 12/);
      const old=normalize(await live.innerText());
      await page.selectOption("#lp-report-operation",{label:"Loteamento"});
      assert(await panel.isHidden());assert.equal(await fields.count(),0);
      await page.selectOption("#lp-report-operation",{label:"Construção nova"});
      assert.match(normalize(await live.innerText()),/simulacao/);
      const same=normalize(await live.locator(".lp-urban-mix").innerText());
      assert(old.includes(same));
      const parkingTest=await caves.innerText();
      await page.click("#lp-report-generate");
      const pdf=page.locator("#lp-preview-content .lp-urban-mix");await pdf.waitFor({timeout:4000});
      if(city==="amadora")assert.equal(await page.locator('#lp-preview-content a[href*="0345903461.pdf"]').count(),1);
      if(city==="vila franca de xira")assert.match(await page.innerText("#lp-preview-content"),/Se este espaço urbanizado estiver na U15/);
      assert.equal(await page.innerText("#lp-preview-content .lp-cave-demand"),parkingTest);
      assert.equal(normalize(await pdf.innerText()),same);
    }finally{delete state.testZones;await closeDialogs(page);}
  }
  for(const city of ["seixal","alcochete"]){
    const sample={...fixtures.find(f=>f.municipio===city),designation:city==="seixal"?"Espaço Residencial":"Espaço urbano consolidado -  São Francisco"};
    sample.row={...sample.row,classe:"Solo Urbano",categoria:"Espaço Habitacional",situacaoPdm:"Vigente"};
    try{
      if(city==="seixal")sample.pt=[-9.097956087297604,38.639355664374094];
      state.testZones=[feature(sample)];
      await select(sample);await page.click("#lp-pq-pdf");
      const sx=city==="seixal",part=sx?".lp-urban-mix":".lp-alc-program";
      const live=page.locator((sx?"#lp-park-live ":"#lp-palm-live ")+part);
      if(sx){
        await page.click("#lp-report-parking > summary",{timeout:3000});
        await page.fill("#lp-park-u0","4");await page.fill("#lp-park-u1","2");
        assert.match(normalize(await live.innerText()),/minimo total 11 uso publico se oferta minima · 30% 3,3/);
        await page.click("#lp-seixal-offer summary");
        await page.fill("#lp-sx-all","14");await page.fill("#lp-sx-pub","4");
        assert.match(normalize(await live.innerText()),/30% da oferta 4,2.*falta para uso publico 0,2/);
        assert.equal(await page.inputValue("#lp-report-dwellings"),"6");
      }else{
        await page.getByText("Programa pretendido (opcional)",{exact:true}).click();
        await page.fill("#lp-report-target","560");await page.fill("#lp-report-dwellings","8");
        assert.equal(await live.count(),0);await page.check("#lp-alc-new",{timeout:3000});
        assert.match(await live.innerText(),/8 lugares/);
        await page.fill("#lp-report-existing","10");assert.equal(await live.count(),0);
        await page.fill("#lp-report-existing","0");await page.check("#lp-alc-new");await page.fill("#lp-report-target","800");
        assert.match(await live.innerText(),/10 lugares/);
      }
      const text=normalize(await live.innerText());
      await page.click("#lp-report-generate");
      await page.locator("#lp-report-preview").waitFor({state:"visible"});
      assert.equal(normalize(await page.locator("#lp-preview-content "+part).innerText({timeout:3000})),text);
    }finally{delete state.testZones;await closeDialogs(page);}
  }
  const sample={...fixtures.find(f=>f.municipio==="barreiro"),designation:"Espaços Urbanos - Habitação em Área Consolidada"};
  sample.row={...sample.row,classe:"Solo Urbano",categoria:"Espaço Habitacional",situacaoPdm:"Vigente"};
  try{
    state.testZones=[feature(sample)];
    await select(sample);await page.click("#lp-pq-pdf");
    await page.getByText("Programa pretendido (opcional)",{exact:true}).click();
    await page.fill("#lp-report-dwellings","7");
    const ref=page.locator("#lp-palm-live .lp-barreiro-ref");
    await ref.waitFor({timeout:3000});
    const message=await ref.innerText();assert.match(message,/Objetivo indicativo · 7 lugares para 7 fogos/);
    await page.selectOption("#lp-report-operation",{label:"Loteamento"});
    assert.equal(await ref.count(),0);
    await page.selectOption("#lp-report-operation",{label:"Construção nova"});
    await page.click("#lp-report-generate");
    assert.equal(await page.locator("#lp-preview-content .lp-barreiro-ref").innerText({timeout:4000}),message);
  }finally{delete state.testZones;await closeDialogs(page);}
}
async function verifySetubal123({page,state,select}){
  for(const [category,type,value] of [["Consolidados","I","849,52"],["Consolidados","II","2548,55"],["a Consolidar","I","849,52"],["a Consolidar","II","2548,55"]]){
    const sample={...fixtures.find(f=>f.municipio==="setubal"),designation:"Solo Urbano - Espaços Habitacionais "+category+" — Tipo "+type};
    sample.row={...sample.row,classe:"Solo Urbano",categoria:"Espaço Habitacional",situacaoPdm:"Vigente"};
    try{
      state.testZones=[feature(sample)];
      await select(sample);await page.click("#lp-pq-pdf");
      const live=page.locator("#lp-st123-live"),check=page.locator("#lp-st123-check");
      await page.fill("#lp-report-area","1699.03");
      // Desde 18/12/2026 os consolidados saem pelo motor, sem caixa manual: a ficha mostra o ramo «interior da parcela» calculado (índice do n.º 9).
      if(category==="Consolidados"){
        assert.equal(await check.isVisible(),false);
        await page.click("#lp-report-generate");await page.locator("#lp-report-preview").waitFor();
        // Num ponto não há cenário (o ponto continua estrito): a ficha pede o prédio ou o desenho. O cálculo com perímetro está em test-report-browser e test-motor.
        const text=await page.innerText("#lp-preview-content");
        assert.ok(/Selecione a parcela ou desenhe os limites/.test(text)&&!/849,52/.test(text),text.slice(0,1500));
        continue;
      }
      if(category==="a Consolidar"){
        assert.match(await live.innerText(),/construção avulsa comum/);
        assert.equal(await check.isVisible(),false);
        await page.selectOption("#lp-report-operation",{label:"Loteamento"});
      }
      await check.check({timeout:4000});
      assert.match(await live.innerText(),category==="Consolidados"?/faixa marginal/:/apenas em loteamento/);
      assert.ok((await live.innerText()).includes(value+" m²"),await live.innerText());
      await page.fill("#lp-report-area","1000");
      assert.equal(await check.isChecked(),false);
      await page.fill("#lp-report-area","1699.03");await check.check();
      await page.click("#lp-report-generate");
      await page.locator("#lp-report-preview").waitFor();
      const text=await page.innerText("#lp-preview-content");
      assert.ok(text.includes(value+" m²"),text.slice(0,1200));
    }finally{delete state.testZones;await closeDialogs(page);}
  }
}
async function verifySetubalSplit({page,state}){
  const sample=fixtures.find(f=>f.municipio==="setubal"),x=sample.pt[0]+.000025;
  const urban=feature(sample),rural=feature(sample);
  Object.assign(urban.properties,{classe_2021:"Solo Urbano",categoria_2021:"Espaço Habitacional",designacao_no_plano:"Solo Urbano - Espaços Habitacionais a Consolidar -Tipo I"});
  Object.assign(rural.properties,{fid:-9,classe_2021:"Solo Rústico",categoria_2021:"Espaço Agrícola",designacao_no_plano:"Solo Rústico - Espaços Agrícolas de Produção"});
  for(const a of urban.geometry.coordinates[0])if(a[0]>x)a[0]=x;
  for(const a of rural.geometry.coordinates[0])if(a[0]<x)a[0]=x;
  try{
    state.testZones=[rural,urban];
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#lp-import-file').setInputFiles({name:'misto.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(feature(sample)))});
    await page.locator('.lp-zone-row').first().waitFor();
    const shortcut=page.locator('.lp-land-quick .lp-try-lot');
    await shortcut.waitFor({timeout:3500});
    const heading=await page.locator('.lp-land-heading h3').innerText();
    assert.match(heading,/75% · Solo Urbano/);
    await page.selectOption('#lp-area-use',{label:'Indústria / logística'});
    assert.equal(await shortcut.count(),0);
    await page.selectOption('#lp-area-use',{label:'Habitação'});
    await shortcut.click();
    const check=page.locator('#lp-st123-check');
    assert.equal(await page.inputValue('#lp-report-operation'),'Loteamento');
    assert.equal(await check.isChecked(),false);
    await check.check({timeout:3000});
    const value=(await page.locator('#lp-st123-live strong').innerText()).match(/([\d,]+) m²/)[1];
    assert.ok(Math.abs(Number(value.replace(',','.'))-Number(await page.inputValue('#lp-report-area'))*.75*.5)<.01);
    await page.click('#lp-report-generate');
    await page.locator('#lp-report-preview').waitFor();
    const text=await page.innerText('#lp-preview-content');
    assert.ok(text.includes(value+' m²')&&text.includes('Solo rústico excluído')&&text.includes(heading));
  }finally{delete state.testZones;await closeDialogs(page);}
}
async function verifyAlcLot({page,state,select}){
  for(const [name,sp,density] of [["Alcochete","3050","30"],["Samouco","2440","24"],["São Francisco","1830","21"]]){
    const sample={...fixtures.find(f=>f.municipio==="alcochete"),designation:"Espaço urbano consolidado - "+name};
    sample.row={...sample.row,classe:"Solo Urbano",categoria:"Não Atribuída",situacaoPdm:"Vigente"};
    try{
      state.testZones=[feature(sample)];
      await select(sample);await page.click("#lp-pq-pdf");
      const live=page.locator("#lp-alc-lot-out"),check=page.locator("#lp-alc-parcel");
      assert.match(await page.innerText("#lp-report-use-notice"),/edifícios confinantes/);
      assert.equal(await check.isVisible(),false);
      await page.selectOption("#lp-report-operation",{label:"Loteamento"});
      await page.fill("#lp-report-area","4999");
      await check.check({timeout:3000});
      await live.locator("summary").click();
      assert.match(await live.innerText(),/contiguidade/);
      await page.selectOption("#lp-report-operation",{label:"Construção nova"});
      assert.equal(await check.isVisible(),false);
      await page.selectOption("#lp-report-operation",{label:"Loteamento"});
      assert.equal(await check.isChecked(),false);
      await page.fill("#lp-report-area","5000");
      if(name==="Samouco"){
        assert.match(await live.innerText(),/sem esclarecer a igualdade/);
        assert.equal(await check.isVisible(),false);
      }else assert.ok(await check.isVisible());
      await page.fill("#lp-report-area","6000");
      await check.check({timeout:3000});
      assert.match(await live.innerText(),/Falta a área/);
      await page.fill("#lp-alc-road","0");
      assert.doesNotMatch(await live.innerText(),/Falta a área/);
      await page.fill("#lp-report-area","6100");
      assert.equal(await check.isChecked(),false);
      await page.fill("#lp-report-area","6000");await check.check();
      await page.fill("#lp-alc-road","100");
      const contents=await live.innerText();
      assert.ok(contents.includes(sp+" m²")&&contents.includes("Fogos pela densidade\t"+density),contents);
      await page.click("#lp-report-generate");
      await page.locator("#lp-report-preview").waitFor();
      const text=await page.innerText("#lp-preview-content");
      assert.ok(text.includes(sp+" m²")&&text.includes("Fogos pela densidade\t"+density),text.slice(0,800));
    }finally{delete state.testZones;await closeDialogs(page);}
  }
}
async function verifyVillages({page,state,select}){
  for(const [city,designation,sourceDate,area,pattern] of [
    ["odivelas","Aglomerado Rural","2024-09-06",2000,/400 m² com 1 piso ou 500 m² com 2.*2,4 fogos/],
    ["moita","Solo Rústico - Aglomerados Rurais","2025-04-14",400,/200 m² de construcao total.*240 m²/]
  ]){
    const sample={...fixtures.find(f=>f.municipio===city),designation,sourceDate};
    sample.row={...sample.row,classe:"Solo Rústico",categoria:"Aglomerado Rural",situacaoPdm:"Vigente"};
    try{
      state.testZones=[feature(sample)];
      await select(sample);
      await pq(page,'#lp-pq-area').fill(String(area));
      const note=page.locator("#lp-pq-use-notice");
      assert.match(normalize(await note.innerText()),pattern);
      const flood=page.locator('#lp-pq-findings a[href*="1116po_17riscci"]');
      assert.equal(await flood.count(),city==="odivelas"?1:0);
      if(city==="odivelas"){
        await pq(page,'#lp-pq-area').fill("833.33");
        assert.match(await note.innerText(),/0,999996 fogos/);
      }else{
        await pq(page,'#lp-pq-area').fill("300");
        assert.match(await note.innerText(),/180 m² de construção total/);
      }
      await pq(page,'#lp-pq-area').fill(String(area));
      await page.click("#lp-pq-pdf");
      await page.selectOption("#lp-report-operation",{label:"Loteamento"});
      assert.doesNotMatch(normalize(await page.innerText("#lp-report-use-notice")),pattern);
      await page.selectOption("#lp-report-operation",{label:"Construção nova"});
      await page.click("#lp-report-generate");
      const pdf=page.locator("#lp-preview-content .lp-use-notice").first();await pdf.waitFor();
      assert.match(normalize(await pdf.innerText()),pattern);
      const source=page.locator('#lp-preview-content a[href*="1116po_17riscci"]');
      assert.equal(await source.count(),city==="odivelas"?1:0);
      if(city==="odivelas"){
        assert.match(await flood.getAttribute("href"),/#page=1&zoom=100,\d+,\d+/);
        assert.equal(await source.getAttribute("href"),await flood.getAttribute("href"));
      }
    }finally{delete state.testZones;await closeDialogs(page);}
  }
}
async function verifyPalmelaMixed({page,state}){
  // Retângulos simulados, com as áreas de uma consulta real de Cabanas. Sem guardar a parcela ou o NIC.
  const source=fixtures.find(f=>f.municipio==="palmela");
  const x=-8.967087,y=38.557279,h=.00025,rad=Math.PI/180;
  const unit=6371008.8**2*rad*(Math.sin((y+h)*rad)-Math.sin((y-h)*rad));
  function rect(w,e,id,label,category){
    const f=feature({...source,fid:id,sourceDate:"2026-08-10",designation:label});
    f.properties.categoria_2021=category;
    f.geometry.coordinates=[[[w,y-h],[e,y-h],[e,y+h],[w,y+h],[w,y-h]]];
    return f;
  }
  const left=x-1272.973027/unit,right=x+3141.536529/unit;
  const parcel=rect(left,right,1,"Terreno simulado","Teste");
  const ec=rect(left,x,2,"Solo Urbano - Espaços Centrais - Centralidade Principal","Espaço Central");
  const h1=rect(x,right,3,"Solo Urbano - Espaços Habitacionais - do tipo 1","Espaço Habitacional");
  try{
    state.testZones=[ec,h1];await page.reload({waitUntil:"domcontentloaded"});
    await page.locator("#lp-import-file").setInputFiles({name:"misto.geojson",mimeType:"application/geo+json",buffer:Buffer.from(JSON.stringify(parcel))});
    const box=page.locator(".lp-area-split");await box.waitFor();
    const text=normalize(await box.innerText()).replace(/\s/g,"");
    assert.match(text,/1570,77m²peloindiceglobal/);
    assert.match(text,/2094,36m²/);
    assert.match(text,/2356,15m²/);
    await page.locator("#lp-area-use").selectOption({label:"Indústria / logística"});
    assert.equal(await box.locator(".lp-part-potential").count(),0);
    await page.locator("#lp-area-use").selectOption({label:"Habitação"});
    await page.click("#lp-open-pdf");
    await page.getByText('Programa pretendido (opcional)',{exact:true}).click();
    await page.locator("#lp-pal-supply summary").click({timeout:3000});
    await page.fill("#lp-pal-total","14");await page.fill("#lp-pal-public","3");
    await page.fill("#lp-report-dwellings","7");
    const offer=normalize(await page.innerText("#lp-palm-live"));
    assert.match(offer,/6 fogos no maximo/);assert.match(offer,/defice na componente publica · 0,5/);
    await page.click("#lp-report-arithmetic summary");
    await page.fill("#lp-report-ius","0.6");
    await page.fill("#lp-report-ref","Exemplo sobre várias zonas");
    await page.check("#lp-report-confirm");
    await page.click("#lp-report-generate");
    await page.waitForSelector("#lp-preview-content .lp-palm-program");
    assert.equal(normalize(await page.innerText("#lp-preview-content .lp-palm-program")),offer);
    assert.match(await page.innerText("#lp-preview-content"),/Simulação manual sobre várias zonas/);
    const pdf=page.locator("#lp-preview-content .lp-part-potential");await pdf.waitFor();
    assert.equal(normalize(await pdf.innerText()),normalize(await box.locator(".lp-part-potential").innerText()));
    assert.doesNotMatch(await pdf.innerText(),/2\s?207,25|2\s?207,26/);
  }finally{delete state.testZones;await closeDialogs(page);}
}

async function verifyAreaQueue({page,state}){
  const sample=fixtures.find(f=>f.municipio==='sintra'),parcel=feature(sample);
  const calls=[],pattern='https://sig.cm-sintra.pt/**/query?*';
  let release;
  const blocked=new Promise(resolve=>{release=resolve});
  const hold=async route=>{
    calls.push(new URL(route.request().url()).pathname);
    await blocked;
    await route.fulfill({json:collection(),headers:cors});
  };
  state.testZones=[parcel];
  await page.route(pattern,hold);
  try{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#lp-import-file').setInputFiles({
      name:'sintra.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(parcel))
    });
    const pending=page.locator('#aml-area-results .lp-decision');
    await pending.getByText(/Sintra.*A verificar condicionantes/).waitFor({timeout:5000});
    await page.waitForFunction(()=>document.querySelector('#aml-area-results')?.innerText.includes('camadas consultadas'),null,{timeout:5000});
    assert.equal(new Set(calls).size,5);
    assert.equal(await pending.locator('.lp-area-split').count(),0);
    release();
    await pending.locator('.lp-area-split').waitFor({timeout:5000});
    assert.equal(calls.length,5);
    assert.doesNotMatch(await pending.innerText(),/A verificar condicionantes/);
  }finally{release();delete state.testZones;await page.unroute(pattern,hold);}
}
async function verifyAreaSplit({page,state}){
  const fixture=fixtures.find(f=>f.municipio==='seixal');
  const parcel=feature(fixture),[x]=fixture.pt;
  const west=feature(fixture),east=feature({...fixture,designation:'Outra zona de ensaio',fid:-2});
  for(const a of west.geometry.coordinates[0])if(a[0]>x)a[0]=x;
  try{
    for(const delta of [0,-.00001,.00001,-.00000005,.00000005]){
      for(const a of east.geometry.coordinates[0])if(a[0]<x+.00003)a[0]=x+delta;
      state.testZones=[west,east];
      state.renFeature=west;
      await page.reload({waitUntil:'domcontentloaded'});
      await page.locator('#lp-import-file').setInputFiles({
        name:'limite.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(parcel)),
      });
      const box=page.locator('.lp-area-split');
      await box.waitFor();
      assert.equal(await box.locator('meter').count(),delta?0:2);
      // Com cobertura completa, o título diz as classes e a área de cada uma; com falha de cobertura mantém a contagem.
      {const h3=await page.locator('.lp-land-heading h3').innerText(),list=/^Solo Urbano · Espaço Residencial \(\d+ m²\); Solo Urbano · Outra zona de ensaio \(\d+ m²\)/;if(delta===.00001)assert.equal(h3,'2 classificações do solo');else if(!delta)assert.match(h3,list);else assert(h3==='2 classificações do solo'||list.test(h3),h3);}
      const targets=box.locator('.lp-zone-target');
      assert.equal(await targets.count(),delta?0:2);
      const overlaps=box.getByText(/REN · .* de sobreposição indicativa/);
      assert.equal(await overlaps.count(),delta?0:1);
      if(!delta){
        const row=box.locator('.lp-zone-row').filter({hasText:/REN · .* de sobreposição indicativa/});
        assert.ok((await overlaps.innerText()).includes(await row.locator('strong').innerText()));
        for(const [i,count] of [[0,1],[1,1],[1,0]]){
          await targets.nth(i).click();
          assert.equal(await page.locator('.lp-zone-focus').count(),count);
          assert.equal(await box.locator('[aria-pressed=true]').count(),count);
          assert.equal(await targets.nth(1-i).getAttribute('aria-pressed'),'false');
        }
        assert.equal(await page.locator('.lp-zone-focus').count(),0);
      }
      if(delta)assert.match(await box.innerText(),/lacunas e sobreposições/);
      else {
        assert.deepEqual(await box.locator('.lp-zone-row b').allTextContents(),['50%','50%']);
        assert.doesNotMatch(await box.innerText(),/Há várias classificações/);
        assert.match(await box.innerText(),/usos admitidos em cada zona/);
      }
      const measures=await box.locator('.lp-zone-measure strong').allTextContents();
      assert.equal(measures.length,delta?0:2);
      assert.doesNotMatch(await page.locator('.lp-decision').innerText(),/Simular parâmetros/);
      await page.click('#lp-open-pdf');
      await page.click('#lp-report-generate');
      await page.locator('#lp-report-preview').waitFor();
      const report=await page.locator('#lp-preview-content').innerText();
      if(delta){
        assert.match(report,delta>0?/Sem cobertura ·/:/Sobreposição entre classes ·/);
        const zoneText=await page.locator('#lp-preview-content .lp-r-zone').allInnerTexts();
        assert.equal(zoneText.length,2);
        assert.doesNotMatch(zoneText.join(' '),/m² \([\d,]+%\)|de sobreposição indicativa/);
      }else for(const area of measures)assert.ok(report.includes(area+' (50%)'),area);
      if(!delta)assert.ok(report.includes(await overlaps.innerText()));
      await closeDialogs(page);
    }
  }finally{delete state.testZones;delete state.renFeature}
}

async function verifyNic({page,state}){
  const sample=fixtures.find(f=>f.municipio==='palmela');
  const field=page.locator('#aml-address'),results=page.locator('#aml-address-results'),offer=page.locator('#lp-cad-offer');
  const nic='ABC000123456',key='**/collections/cadastro/items/*?*',bbox='**/collections/cadastro/items?*';
  const base=feature(sample),hole=base.geometry.coordinates[0].map(pt=>pt.map((v,i)=>sample.pt[i]+(v-sample.pt[i])/2));
  const parcel={type:'Feature',id:nic,properties:{nationalcadastralreference:nic,administrativeunit:'150804'},geometry:{type:'MultiPolygon',coordinates:[[base.geometry.coordinates[0],hole.reverse()]]}};
  let reply=parcel,byPoint=[parcel];
  const lookup=r=>r.fulfill({headers:cors,json:reply}),local=r=>r.fulfill({headers:cors,json:collection(byPoint)});
  await page.route(key,lookup);await page.route(bbox,local);
  const search=async q=>{await field.fill(q);await field.press('Enter');};
  try{
    await page.reload({waitUntil:'domcontentloaded'});
    state.fixture=sample;
    await search('https://example.org/visualizadorCadastro/?nic='+nic);
    await results.getByText(/ligação da DGT/).waitFor();
    await search('ABC123456');
    await results.getByText(/três letras/).waitFor();
    reply={...parcel,properties:{...parcel.properties,validto:'2020-01-01'}};
    await search('https://snic.dgterritorio.gov.pt/visualizadorCadastro/?nic='+nic);
    await results.getByText(/não confirmou um prédio atual/).waitFor();
    assert(await offer.isHidden());
    const retry=pq(page,'#lp-pq-cad'),source='a[href$="?nic='+nic+'"]';
    assert.equal(await results.locator(source).count(),1);
    await page.locator('#map').click({position:{x:183,y:142}});
    await results.locator(source).waitFor({state:'detached'});
    reply=parcel;
    byPoint=[{...parcel,properties:{...parcel.properties,nationalcadastralreference:'ABC000123455'}}];
    await search(nic);
    await results.getByText(/não confirmou o mesmo NIC/).waitFor();
    assert(await offer.isHidden());
    await retry.click();
    await results.getByText(/não confirmou o mesmo NIC/).waitFor();
    assert(await offer.isHidden(),'Uma repetição tem de preservar o NIC original');
    await pq(page,'#lp-pq-area').fill(area);
    await preview(page);
    assert.equal(await page.locator('#lp-preview-content .lp-gap '+source).count(),1);
    await closeDialogs(page);
    byPoint=[parcel];
    await retry.click();await offer.waitFor();
    assert.equal(await results.locator(source).count(),0);
    await preview(page);
    assert.equal(await page.locator('#lp-preview-content .lp-gap '+source).count(),0);
    await closeDialogs(page);
    await offer.getByText('Só o ponto').click();
    await offer.waitFor({state:'hidden'});
    await search('abc 000 123 456');
    await offer.waitFor();
    assert.match(await offer.innerText(),/ABC000123456/);
    assert.equal(await offer.locator('a').getAttribute('href'),'https://snic.dgterritorio.gov.pt/visualizadorCadastro/?nic='+nic);
    await offer.getByText('Analisar terreno').click();
    await page.locator('.lp-area-split').waitFor();
    assert.match(await page.locator('#aml-area-results').textContent(),/Cadastro DGT/);
  }finally{await page.unroute(key,lookup);await page.unroute(bbox,local);await page.reload({waitUntil:'domcontentloaded'});}
}

async function verifySearch({page,state}){
  const fixture=fixtures.find(f=>f.municipio==='lisboa');
  const [lon,lat]=fixture.pt;
  const field=page.locator('#aml-address'),results=page.locator('#aml-address-results');
  const search=async q=>{await field.fill(q);await field.press('Enter')};
  let calls=0;
  const route='https://nominatim.openstreetmap.org/**';
  await page.route(route,async request=>{
    calls++;
    const params=new URL(request.request().url()).searchParams;
    assert.equal(params.get('format'),'geocodejson');
    assert.equal(params.get('addressdetails'),'1');
    const feature=(label,level7,x,y)=>({type:'Feature',geometry:{type:'Point',coordinates:[x,y]},properties:{geocoding:{label,admin:{level7}}}});
    const name='Praça de ensaio, Lisboa';
    const match=feature(name,'Lisboa',lon,lat);
    const features=params.get('q')==='1000-001'?[
      feature('Ensaio, Torres Vedras, Lisboa','Torres Vedras',-9.26,39.09),
      feature('Sem concelho',undefined,lon+0.002,lat),
      feature('Ensaio, Almada','Almada',-9.156,38.678),
      match,match,feature(name,'Lisboa',lon+0.001,lat),feature('Inválido','Lisboa',0,0)
    ]:[];
    await request.fulfill({headers:{'access-control-allow-origin':'*'},json:{type:'FeatureCollection',features}});
  });
  try{
    await search('ab');
    assert.match(await results.innerText(),/três caracteres/);
    await search('-9.13, 38.71');
    assert.match(await results.innerText(),/latitude/);
    assert.equal(calls,0);
    await search('Morada fictícia');
    await results.getByText('Introduzir coordenadas').click();
    assert(await page.locator('#aml-coord').isVisible());
    await page.locator('#lp-tools summary').first().click();
    state.fixture=fixture;
    await search(lat.toString().replace('.',',')+'; '+lon.toString().replace('.',','));
    await page.waitForFunction(pt=>document.querySelector('#lp-pq-coords').textContent===pt,lat.toFixed(6)+', '+lon.toFixed(6));
    assert.equal(calls,1);
    await page.waitForTimeout(1250);
    await page.locator('#aml-city').selectOption({label:'Lisboa'});
    await search('1000-001');
    const buttons=results.locator('button');
    await buttons.filter({hasText:'Praça de ensaio'}).first().waitFor();
    assert.equal(await buttons.count(),5);
    assert.equal(await buttons.nth(0).locator('small').innerText(),lat+', '+lon);
    assert.equal(await buttons.nth(1).locator('small').innerText(),lat+', '+(lon+0.001));
    assert.match(await buttons.nth(2).innerText(),/Almada/);
    assert.equal(await buttons.nth(3).innerText(),'Sem concelho');
    assert.match(await buttons.nth(4).innerText(),/Fora da AML/);
    await buttons.nth(0).click();
    assert.equal(await field.inputValue(),'Praça de ensaio, Lisboa');
    assert.equal(await results.innerText(),'');
    assert.equal(calls,2);
  }finally{await page.unroute(route)}
}

async function verifyPointNavigation({page,select}){
  const original=page.viewportSize();
  try{
    for(const viewport of [original,{width:390,height:844},{width:320,height:680}]){
      await page.setViewportSize(viewport);
      await select(fixtures.find(f=>f.municipio==='setubal'));
      const nav=page.locator('#lp-nav');
      const local=page.locator('#lp-local');
      assert.equal(await local.count(),1);
      assert(await local.evaluate(el=>{
        const box=el.getBoundingClientRect();
        // Desde 18/12 o resultado vem primeiro e as camadas do local logo a seguir.
        return box.top>=document.querySelector('#lp-point-quick').getBoundingClientRect().bottom-1;
      }),'As camadas devem ficar depois do resultado');
      await page.locator('#lp-open-layers').click();
      assert(await local.evaluate(el=>document.activeElement===el&&el.getBoundingClientRect().top>=0&&el.getBoundingClientRect().top<innerHeight));
      assert(await local.locator('#lp-zone-toggle').isVisible());
      const area=await pq(page,'#lp-pq-area').inputValue();
      assert.match(await page.locator('#lp-pq-next').innerText(),/Próximo passo/);
      for(const id of ['lp-conditions','lp-audit']){
        await page.selectOption('#lp-section-choice',id);
        assert(await page.locator('#'+id).evaluate(el=>document.activeElement===el && el.getBoundingClientRect().top<innerHeight));
      }
      assert(await page.locator('#lp-audit details').first().evaluate(e=>e.open));
      await nav.locator('[data-jump="out"]').click();
      const top=await page.locator('#lp-pq-status').boundingBox();
      const bar=await nav.boundingBox();
      assert(top.y>=bar.y+bar.height && top.y<viewport.height/2,'O resumo deve mostrar a conclusão');
      const width=await page.evaluate(()=>document.documentElement.scrollWidth);
      assert(width<=viewport.width,`A ficha ocupa ${width} px num ecrã de ${viewport.width} px`);
      await nav.locator('[data-jump="map"]').click();
      assert(await page.locator('#aml-address').evaluate(e=>e.getBoundingClientRect().top>=0));
      assert.equal(await pq(page,'#lp-pq-area').inputValue(),area);
      if(viewport.width===390){
        const map=page.locator('#map'),draw=pq(page,'#lp-pq-draw');
        const actions=page.locator('.lp-map-draw-actions');
        await draw.click();
        assert.equal(await page.evaluate(()=>scrollY),0);
        assert.equal(await page.locator('#legend').isVisible(),false);
        await map.click({position:{x:120,y:105}});
        await actions.getByText('Cancelar').click();
        assert.equal(await pq(page,'#lp-pq-area').inputValue(),area);
        await draw.click();
        for(const [x,y] of [[120,105],[250,180],[250,105],[120,180]])await map.click({position:{x,y}});
        await actions.getByText('Concluir').click();
        await page.locator('#aml-area-results').getByText('Geometria inválida').first().waitFor({timeout:5000});
        assert(await page.locator('#lp-open-pdf').isDisabled());
        await page.locator('#lp-open-pdf').evaluate(button=>button.click());
        assert(!await page.locator('#lp-report-dialog').isVisible(),'Nunca abrir a ficha anterior num desenho inválido');
        await page.getByText('Voltar a desenhar',{exact:true}).click();
        for(const [x,y] of [[120,105],[250,105],[250,180]])await map.click({position:{x,y}});
        const finish=actions.getByText('Concluir');
        assert(await finish.isEnabled());
        await actions.getByText('Desfazer').click();
        assert(await finish.isDisabled());
        await map.click({position:{x:210,y:190}});
        await finish.click();
        await page.locator('.lp-area-hero').waitFor({timeout:5000});
        assert(!await page.locator('#lp-point-quick').isVisible());
        assert.equal(await local.getAttribute('aria-label'),'Camadas do terreno');
        assert.equal(await local.locator('[data-layer^="here-"]:not(#lp-zone-toggle)').count(),0);
        await page.waitForFunction(()=>document.querySelector('#aml-message').textContent.includes('Análise do terreno concluída'),null,{timeout:8000});
        await page.locator('#lp-open-pdf').click();
        assert(await page.locator('#lp-report-geometry').isVisible());
        assert.notEqual(await page.locator('#lp-report-area').inputValue(),area);
        await page.locator('#lp-report-generate').click();
        await page.locator('#lp-report-preview').waitFor({timeout:5000});
        await closeDialogs(page);
        await page.locator('#aml-clear').evaluate(el=>el.click());
      }
    }
  }finally{await page.setViewportSize(original)}
}

async function run() {
  await fs.mkdir(output, {recursive: true});
  const harness = await openAmlBrowser();
  const {page, state, problems} = harness;
  const evidence = [];
  let ren;
  try {
    for (const fixture of fixtures) {
      const {municipio, fid, row, pt, article, source, variants} = fixture;
      const label = `${municipio} / ${fid} / ${row.classe} / ${row.categoria}`;
      try {
        await harness.select(fixture);
        const item = await verifyIdentity(page, fixture);
        const quick = await observeArticle(page.locator('#lp-point-quick'), fixture);
        const report = await observeArticle(item, fixture);
        evidence.push({municipio, label, point: pt, observedAttributes:fixture.observed, expectedArticle: article, source,
          coverageVariants: variants, quick, report});
        console.log(`${label}: ficha e relatório OK · artigo ficha ${quick.result} · artigo relatório ${report.result}`);
        for (const [surface, result] of [['ficha rápida', quick], ['relatório', report]]) {
          if (result.missing.length) {
            problems.push(`${label}: ${surface} sem o artigo esperado ${article} (em falta: ${result.missing.join(', ')})`);
          }
        }
      } catch (error) {
        problems.push(`${label}: ${error.message}`);
        console.error(`${label}: ${error.message.split('\n')[0]}`);
      } finally {
        await closeDialogs(page);
      }
    }
    await verifySearch(harness);
    await verifyNic(harness);
    await verifyPointNavigation(harness);
    await verifyLayerContrast(harness);
    await verifyLocalLayers(harness);
    await verifyUse(harness);
    await verifyMoitaLots(harness);
    await verifyFireClass(harness);
    await verifyRuralHousing(harness);
    await verifyPreviewUpdate(harness);
    await verifyPreviewUpdate(harness,true);
    await verifyLouresRen(harness);
    await verifyPalmelaFiles(harness);
    await verifyPalmelaEstate(harness);
    await verifyPermit209(harness);
    await verifyPermit079(harness);
    await verifyLotContour(harness);
    await verifyPermit176(harness);
    await verifyPermit220(harness);
    await verifyAdjacentLots(harness);
    await verifyCadastre(harness);
    await verifyStalledBody(harness);
    await verifyParcelLayers(harness);
    await verifyLandSummary(harness);
    await verifySetubalChanges(harness);
    await verifyToolbarPress(harness);
    await verifyOfferPosition(harness);
    await verifyCaves(harness);
    await verifyLotNumber(harness);
    await verifyHistoricalLibrary(harness);
    await verifyMontijoCais(harness);
    await verifyLouresAccess(harness);
    await verifyStreet(harness);
    await verifyStoreys(harness);
    await verifyLisbonParking(harness);
    await verifyProgramParking(harness);
    await verifyOeirasParking(harness);
    await verifyTalaide(harness);
    await verifyCascaisParking(harness);
    await verifyParking(harness);
    await verifyMixComparison(harness);
    await verifyCaveDemand(harness);
    await verifyMunicipalGap(harness);
    await verifyPermitLookup(harness);
    await verifyZoneGap(harness);
    await verifyLisbonSheet(harness);
    await verifyUnreadableClassification(harness);
    await verifyLisbonPlans(harness);
    await verifyMissingDocuments(harness);
    await verifyRuleFailure(harness);
    await verifyPlanSheets(harness);
    await verifyReserveSheet(harness);
    await verifyRioSheet(harness);
    await verifyRanParcel(harness);
    ren = await verifyRen(harness);
    await verifyInvalidRen(harness);
    await verifyResidual(harness);
    await verifyPalmelaMixed(harness);
    await verifySetubal123(harness);
    await verifySetubalSplit(harness);
    await verifyAlcLot(harness);
    await verifyVillages(harness);
    await verifyUrbanMix(harness);
    await verifyGeometricCross(harness);
    await verifyAreaQueue(harness);
    await verifyAreaSplit(harness);
    ren.residual = {controlAvailable:true, mapBlocked:true, reportBlocked:true};
  } finally {
    await harness.close();
  }

  if (state.missingLocal.size) problems.push(`Recursos locais em falta: ${[...state.missingLocal].join(', ')}`);
  const limits = 'Pontos, designações, datas e artigos esperados provêm da amostra CRUS registada. '
    + 'A classe e a categoria de cada ponto são verificadas contra a cobertura agregada. As variantes adicionais não são atribuídas ao ponto. Geometria, serviços e imagem são simulados. '
    + 'O teste compara números de artigos e diplomas, sem validar números de parágrafos. '
    + 'Ficheiros de dados e lógica da aplicação são usados sem alterações. A rede externa do navegador é bloqueada.';
  await fs.writeFile(path.join(output, 'aml-browser-result.json'), JSON.stringify({
    limits, sampleSource: spatialSample.source, sampleWorkflow: spatialSample.workflow,
    observations: evidence, ren, problems,
  }, null, 2));
  console.log(limits);
  for(const m of ['loures','odivelas','alcochete','moita'])assert(theoryShown.has(m),'Cenário pela regra em falta em '+m);
  console.log(`${new Set(evidence.map(({municipio}) => municipio)).size}/18 municípios e ${evidence.length}/${fixtures.length} variantes chegaram à ficha e ao relatório.`);
  assert.equal(problems.length, 0, problems.join('\n'));
  console.log(`Painel do ponto: ${quickFallbacks.area} áreas escritas no estado oculto, ${quickFallbacks.use} usos alterados com o seletor oculto, ${quickFallbacks.define} aberturas de «Definir o terreno».`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run();
