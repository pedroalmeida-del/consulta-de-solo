// Cópia do motor para a prova independente (lê ../bruto e ../esperado; sem perímetros).
// Motor da prova final · passo 1: recolhe a ficha da app para cada caso (lote ou perímetro).
// Uso: node recolher.mjs --saida <pasta> [--base URL | --local <checkout>] [--workers 3] [--so id1,id2] [--pdf <pasta>] [--concelho slug]
// Cada caso (lotes de ../terrenos/bruto e perímetros de ./perimetros/*.json) é importado como GeoJSON,
// espera-se que a análise estabilize e guarda-se o texto da análise no mapa e o da ficha (pré-visualização do PDF).
// Retoma: os casos já recolhidos em <saida>/capturas são saltados.
import {createRequire} from 'node:module';
import {execSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const req = createRequire(import.meta.url);
let pw; try { pw = req('playwright'); } catch { pw = req(execSync('npm root -g').toString().trim() + '/playwright'); }
const {chromium} = pw;
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const saida = opt('saida'); if (!saida) { console.error('falta --saida'); process.exit(2); }
const workers = +opt('workers', 3);
const so = opt('so', '') ? opt('so').split(',') : null;
const concelho = opt('concelho', null);
const local = opt('local', null);
let base = opt('base', 'https://pedroalmeida-del.github.io/consulta-de-solo/');
const pdfDir = opt('pdf', null);
if (pdfDir) fs.mkdirSync(pdfDir, {recursive: true});
const maxSettle = +opt('espera-max', 120) * 1000;

// Uso a selecionar na app, pelo tipo de lote (a ficha usa «Habitação» por defeito)
function usoDe(tipo, classe = '') {
  const t = tipo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // «outra categoria» é um rótulo genérico: se a classe esperada for de atividades económicas ou indústria, o uso é esse (18/12/2026)
  if (/outra categoria/.test(t) && /atividades econ|industri/.test(classe.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())) return 'Indústria / logística';
  if (/atividades econ|industri|armaz|logist/.test(t)) return 'Indústria / logística';
  if (/turis/.test(t)) return 'Turismo';
  if (/equipamento|outra categoria/.test(t)) return 'Outro / a definir';
  return null;
}
function casos() {
  const out = [];
  const bruto = path.join(here, '../bruto');
  for (const f of fs.readdirSync(bruto).filter(f => f.endsWith('.json')).sort()) {
    const d = JSON.parse(fs.readFileSync(path.join(bruto, f)));
    // O uso sai do tipo da resposta esperada (o do ficheiro bruto é um rótulo genérico)
    const ep = path.join(here, '../esperado', f);
    const esp = fs.existsSync(ep) ? Object.fromEntries(JSON.parse(fs.readFileSync(ep)).lotes.map(x => [x.id, x.tipo])) : {};
    const espClasse = fs.existsSync(ep) ? Object.fromEntries(JSON.parse(fs.readFileSync(ep)).lotes.map(x => [x.id, x.classe?.resposta || ''])) : {};
    for (const l of d.lotes) if (l.lote) out.push({id: l.id, municipio: d.municipio, tipo: l.tipo, uso: usoDe(esp[l.id] ?? l.tipo, espClasse[l.id] || ''), origem: 'lote', geometry: l.lote});
  }
  const per = path.join(here, 'sem-perimetros');
  if (fs.existsSync(per)) for (const f of fs.readdirSync(per).filter(f => f.endsWith('.json')).sort()) {
    const d = JSON.parse(fs.readFileSync(path.join(per, f)));
    out.push({id: d.id, municipio: d.municipio, tipo: 'perímetro multi-classe', origem: 'perimetro', geometry: d.geometry});
  }
  return out.filter(c => (!so || so.includes(c.id)) && (!concelho || c.municipio === concelho));
}

let server = null;
if (local) {
  const port = 8800 + Math.floor(Math.random() * 500);
  server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {cwd: local, stdio: 'ignore'});
  base = `http://127.0.0.1:${port}/`;
  await new Promise(r => setTimeout(r, 1500));
}

fs.mkdirSync(path.join(saida, 'capturas'), {recursive: true});
const browser = await chromium.launch();
const fila = casos().filter(c => !fs.existsSync(path.join(saida, 'capturas', c.id + '.json')));
console.log(`${fila.length} casos por recolher em ${base}`);

async function um(c) {
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
  const page = await ctx.newPage();
  const falhas = [];
  page.on('console', m => { const t = m.text(); if (/fail|falh|erro|error/i.test(t) && falhas.length < 40) falhas.push(t.slice(0, 200)); });
  page.on('pageerror', e => falhas.push('pageerror: ' + String(e.message).slice(0, 200)));
  const t0 = Date.now();
  const r = {id: c.id, municipio: c.municipio, tipo: c.tipo, origem: c.origem, base, recolhido_em: new Date().toISOString()};
  try {
    await page.goto(base, {waitUntil: 'domcontentloaded', timeout: 60000});
    await page.locator('#lp-import-file').setInputFiles({name: c.id + '.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(JSON.stringify({type: 'Feature', properties: {}, geometry: c.geometry}))});
    const area = page.locator('#aml-area-results');
    await area.waitFor({state: 'visible', timeout: 60000}).catch(() => {});
    const settle = async () => {
      let last = '', estavel = 0, texto = '';
      const ini = Date.now();
      while (Date.now() - ini < maxSettle) {
        await page.waitForTimeout(2000);
        texto = await area.innerText().catch(() => '');
        const ocupado = /em curso|A consultar|A carregar|A analisar/i.test(texto);
        if (texto && texto === last && !ocupado) estavel += 2; else estavel = 0;
        last = texto;
        if (estavel >= 8) break;
      }
      return {texto, ok: estavel >= 8};
    };
    let st = await settle();
    if (c.uso) {
      r.uso = c.uso;
      await page.locator('#lp-area-use').selectOption({label: c.uso}).catch(e => { r.uso_erro = String(e.message).slice(0, 120); });
      st = await settle();
    }
    r.estavel = st.ok;
    r.analise = st.texto;
    r.analise_completa = await area.evaluate(e => e.textContent.replace(/\s+\n/g, '\n')).catch(() => '');
    r.msg = await page.locator('#aml-msg').innerText().catch(() => '');
    await page.locator('#lp-open-pdf').click({timeout: 15000});
    await page.locator('#lp-report-generate').click({timeout: 15000});
    await page.locator('#lp-preview-content').waitFor({state: 'visible', timeout: 60000});
    await page.waitForTimeout(4000);
    r.ficha = await page.locator('#lp-preview-content').innerText();
    if (pdfDir) { await page.emulateMedia({media: 'print'}); await page.pdf({path: path.join(pdfDir, c.id + '.pdf'), format: 'A4', printBackground: true, margin: {top: '12mm', bottom: '12mm', left: '10mm', right: '10mm'}}); await page.emulateMedia({media: null}); r.pdf = c.id + '.pdf'; }
    r.ficha_links = await page.locator('#lp-preview-content a[href]').evaluateAll(a => a.map(x => ({t: x.textContent.trim().slice(0, 80), h: x.href})).slice(0, 80)).catch(() => []);
  } catch (e) { r.erro = String(e.message).slice(0, 300); }
  r.falhas_consola = falhas;
  r.duracao_s = Math.round((Date.now() - t0) / 1000);
  await ctx.close();
  return r;
}

let i = 0, feitos = 0;
async function worker() {
  while (i < fila.length) {
    const c = fila[i++];
    let r = await um(c);
    if (r.erro && !r.analise) r = await um(c);
    fs.writeFileSync(path.join(saida, 'capturas', c.id + '.json'), JSON.stringify(r, null, 1));
    console.log(`${++feitos}/${fila.length} ${c.id} ${r.duracao_s}s${r.erro ? ' ERRO ' + r.erro : ''}${r.estavel === false ? ' (não estabilizou)' : ''}`);
  }
}
await Promise.all(Array.from({length: workers}, worker));
await browser.close();
if (server) server.kill();
