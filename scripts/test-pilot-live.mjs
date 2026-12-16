// Optional integration test. Real CRUS and named municipal layers, simulated remaining services and imagery.
// The browser stays offline. A restricted Node relay replays official responses for fixed public test points.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {openAmlBrowser,amlFixtures} from './test-aml-browser.mjs';

const samples=[
  {id:'setubal',city:'setubal',pt:[-8.8300833325992,38.53721645787658],fid:[202405],expect:/Cartografia anterior/i},
  {id:'fronteira',city:'setubal',pt:[-8.829878715267022,38.538457411219746],fid:[201999,202132,202405],expect:/classificaç.*vers/i},
  {id:'reservas',city:'seixal',pt:[-9.136,38.583],layers:[641,643,845],expect:/REN — delimitação municipal/},
  {id:'seixal-4233',city:'seixal',pt:[-9.10121502073485,38.6154643370931],layers:[957],expect:/2.º aditamento ao alvará 4\/1981/},
  {id:'seixal-4228',city:'seixal',pt:[-9.101771957077855,38.6209903061489],layers:[957],expect:/8\/88/},
  {id:'palmela-247',city:'palmela',pt:[-8.91170768327842,38.64080921203],layers:[0,3],lot:69,oid:2986,amendments:[],expect:/Plantas com aditamentos distintos \(3, 4\)/},
  {id:'palmela-58',city:'palmela',pt:[-8.91232068674789,38.63988629469855],layers:[0,3],lot:58,oid:2954,amendments:[3],expect:/27,45 m² de construção em cave/},
  {id:'palmela-198',city:'palmela',pt:[-8.910280272260923,38.63886318811724],layers:[0,3],lot:198,oid:7226,amendments:[2,4],expect:/fração O, loja 14/},
  {id:'limite-lote',city:'palmela',pt:[-8.911575505771543,38.638908850204125],layers:[0,3],expect:/Plantas com aditamentos distintos \(3, 4\)/},
  {id:'079-7',city:'palmela',pt:[-8.882815273056611,38.57395828662785],oid079:2017,fid:[236005],layers:[0,3],expect:/180 m² de área bruta/},
  {id:'079-11',city:'palmela',pt:[-8.882767735056092,38.57359561790163],oid079:2921,fid:[236005],layers:[0,3],expect:/150 m² de construção/},
  {id:'079-15',city:'palmela',pt:[-8.881329742260602,38.573604725238525],oid079:2938,fid:[236005],layers:[0,3],expect:/356 m² de construção/},
  {id:'175-3',city:'palmela',pt:[-8.931631284457955,38.588307059765775],layers:[0,3],oid175:3384,expect:/49,90%/},
  {id:'175-5',city:'palmela',pt:[-8.932305367255701,38.58924902034294],layers:[0,3],oid175:3386,expect:/retificação da 9.ª alteração mantém/},
  {id:'175-7',city:'palmela',pt:[-8.933070542836719,38.59014647329136],layers:[0,3],oid175:3388,expect:/Alvará 175 · lote 7/},
  {id:'175-9',city:'palmela',pt:[-8.932696504263847,38.591091109416155],layers:[0,3],oid175:3390,expect:/59,84%/},
  {id:'175-15',city:'palmela',pt:[-8.930574005639015,38.58785778330737],layers:[0,3],oid175:3396,expect:/uso industrial ou de armazém/},
  {id:'175-17',city:'palmela',pt:[-8.93314618733183,38.59128217016928],layers:[0,3],oid175:3398,expect:/planta identifica parte em RAN/},
  {id:'252-32',city:'palmela',pt:[-9.01076479814419,38.59743309653834],layers:[0,3],expect:/Comparar lote 32/},
  {id:'252-35',city:'palmela',pt:[-9.011657074884392,38.597554553051225],layers:[0,3],expect:/Comparar lote 35/},
  {id:'218',city:'palmela',pt:[-8.914522923361552,38.57130018350287],layers:[0],expect:/mapas de quantidades e orçamentos/},
  {id:'088',city:'palmela',pt:[-8.832439620521484,38.56906529703077],layers:[0],expect:/título de 1985/},
  {id:'268',city:'palmela',pt:[-8.882179382581265,38.5674163687083],layers:[0],expect:/Aditamento à mesma alteração/},
];
const sets={'--palmela-175':['palmela-175',/^175-/],'--seixal-lotes':['seixal-lotes',/^seixal-/],'--palmela-079':['palmela-079',/^079-/],'--palmela-atos':['palmela-atos',/^(252-|088$|218$|268$)/]};
const [output,match]=sets[process.argv[2]]||['aml',/.*/];
const cases=samples.filter(c=>match.test(c.id));
const remote=new Map([
  ['https://ogcapi.dgterritorio.gov.pt/collections/crus/items','crus'],
  ['https://geoportal.cm-palmela.pt/arcgis/rest/services/GestaoUrbanistica/MapServer/0/query',0],
  ['https://geoportal.cm-palmela.pt/arcgis/rest/services/GestaoUrbanistica/MapServer/3/query',3],
  ['https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_MUNI_INTER/MapServer/957/query',957],
  ...[641,643,845].map(n=>['https://sig.cm-seixal.pt/arcgis/rest/services/SERV_GEST_TERRITORIO_INTER/MapServer/'+n+'/query',n]),
]);
await fs.mkdir('test-output',{recursive:true});
const h=await openAmlBrowser(),{page,state,problems}=h;
let current;
const results=[];
page.setDefaultTimeout(28000);
await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),id=remote.get(url.origin+url.pathname);
  const c=current;
  if(!c||id===undefined||(id!=='crus'&&!c.layers?.includes(id)))return route.fallback();
  const q=url.searchParams;
  if(id==='crus'&&q.get('limit')!=='50'||id!=='crus'&&q.get('geometryType')!=='esriGeometryPoint')return route.fallback();
  try{
    const response=await fetch(url,{signal:AbortSignal.timeout(20000),redirect:'error'});
    assert(response.ok,'HTTP '+response.status);
    const json=await response.json();
    assert(Array.isArray(json.features),JSON.stringify(json.error));
    if(id==='crus')state.crusRequests++;
    const rows=json.features.map(f=>f.properties?.fid??f.properties?.OBJECTID??f.properties?.objectid??f.id);
    c.observed[id]=rows;
    await route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
  }catch(e){
    problems.push(c.id+' / '+id+' / '+e.message);
    await route.fulfill({status:503,headers:{'access-control-allow-origin':'*'}}).catch(()=>{});
  }
});
try{
  for(const sample of cases){
    current={...sample,observed:{}};
    const c=current;
    try{
      await h.select({...amlFixtures.find(f=>f.municipio===c.city),pt:c.pt});
      const quick=await page.locator('#lp-point-quick').innerText();
      const cap=await page.locator('#lp-pq-capacity').innerText();
      assert(!/Cenário indicativo|A interpretar|500\s*m²/.test(cap),cap);
      assert(c.observed.crus?.length,'Sem amostra CRUS');
      for(const id of c.fid||[])assert(c.observed.crus.includes(id),String(id));
      for(const id of c.layers||[])assert(c.observed[id]?.length,'Sem registo municipal '+id);
      if(c.id==='fronteira')assert.equal(await page.locator('#lp-pq-zone b').count(),3);
      const controls=page.locator('#lp-local');
      if(c.id==='reservas'){
        assert(await controls.isVisible());
        const labels=await controls.innerText();
        for(const s of ['REN — delimitação municipal','RAN — delimitação municipal','Risco de incêndio alto/muito alto'])assert(labels.includes(s),s);
      }
      if(c.id==='seixal-4233'){
        await page.waitForSelector('#lp-planning .lp-zone-docs p',{state:'attached',timeout:3500});
        await page.locator('#lp-lot-number').fill('27');
        await page.locator('#lp-lot-docs a[href*="aviso_aditamento_10_2024.pdf"]').waitFor({timeout:3500});
        assert.match(await page.locator('#lp-lot-note').innerText(),/uniu os lotes 26 e 27/);
      }
      if(c.id==='seixal-4228'){
        assert.equal(await page.locator('#lp-lot-number').inputValue(),'');
        await page.locator('#lp-lot-number').fill('27');
        assert.match(await page.locator('#lp-lot-note').innerText(),/por localizar/);
      }
      const screen=quick+' '+(c.id==='reservas'?await controls.innerText():'')+' '+await page.locator('#lp-planning').textContent();
      if(c.id==='limite-lote'){
        assert.deepEqual(c.observed[3],[7226]);
        assert.match(quick,/Lote por confirmar/);
        assert.doesNotMatch(quick,/Lote cartográfico 198|fração O, loja 14/);
      }
      if(c.oid079){
        assert.deepEqual(c.observed[0],[1295]);
        assert.deepEqual(c.observed[3],[c.oid079]);
        assert.match(quick,/1\s?000 m² indicados/);
      }
      if(c.lot){
        assert.deepEqual(c.observed[0],[1214]);
        assert.deepEqual(c.observed[3],[c.oid]);
        assert(quick.includes('Lote cartográfico '+c.lot+' · alvará 247'),quick.slice(-800));
        assert(!quick.includes('Usar área do lote indicada: 0'));
      }
      assert.match(screen,c.expect);
      await page.evaluate(async()=>{
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async url=>{window.copiedPoint=url;}}});
        await document.getElementById('aml-share').onclick();
      });
      const shared=new URL(await page.evaluate(()=>window.copiedPoint));
      assert.deepEqual(['lon','lat'].map(k=>Number(shared.searchParams.get(k))),c.pt);
      await h.preview();
      const report=page.locator('#lp-preview-content');
      const text=await report.innerText();
      const reopened=await report.getByRole('link',{name:/Reabrir ponto/}).getAttribute('href');
      assert.equal(reopened,shared.href);
      assert.match(text,c.expect);
      if(c.oid175){
        assert(c.observed[0].includes(1285)&&c.observed[0].includes(654));
        assert.deepEqual(c.observed[3],[c.oid175]);
        assert.doesNotMatch(text,/não foi identificado um lote individual inequívoco/);
        if(c.id==="175-3")assert.match(text,/Estacionamento · alvará 175, lote 3\s+A 2.ª alteração prevê 27 lugares/);
        if(c.id==="175-17")assert.equal(await report.locator(".lp-r-parking").count(),0);
        for(const node of [page.locator('#lp-pq-findings'),report]){
          const notice=node.locator('.lp-gap').filter({hasText:'Alvará 175'});
          assert.equal(await notice.count(),1);
          assert.match(await notice.textContent(),/Sobreposição com L-12\/89/);
          assert.match(await notice.textContent(),/planta original de 1992/);
          assert.equal(await notice.locator('a[href*="alvara_175_alt9_adit"]').count(),Number(c.id==='175-5'));
          assert.equal(await notice.locator('a[href*="ps_L-3_90_alt15"]').count(),1);
        }
      }
      if(c.id.startsWith("252-")){
        assert.doesNotMatch(text+screen,/235,72 m²/);
        assert.match(text,/Lote cartográfico (32|35) · processo L-23\/97 · alvará 252 por confirmar/);
        assert.equal((text.match(/L-16\/95/g)||[]).length,1);
        for(const node of [page.locator('#lp-pq-findings'),report]){
          assert.equal(await node.locator('a[href$="alvara_252_alt'+(c.id==='252-32'?3:1)+'.pdf"]').count(),1);
          assert.equal(await node.locator('a[href$="alvara_252_alt'+(c.id==='252-32'?1:3)+'.pdf"]').count(),0);
          assert.match(await node.innerText(),/L-16\/95/);
        }
      }
      if(c.id==='limite-lote'){
        assert.match(text,/não foi identificado um lote individual/);
        assert.doesNotMatch(text,/Lote cartográfico 198|fração O, loja 14/);
        assert.equal(await report.locator('a[href*="alvara_247_alt4.pdf"]').count(),0);
      }
      if(c.lot){
        assert(text.includes('Lote cartográfico '+c.lot+' · alvará 247'));
        assert.match(text,/Áreas e parâmetros a zero no SIG/);
        assert.doesNotMatch(text,/Área (?:do lote|de construção)\s+0 m²/);
        for(const n of [2,3,4]){
          const selector='a[href*="alvara_247_alt'+n+'.pdf"]';
          for(const node of [page.locator('#lp-point-quick'),report])
            assert.equal(await node.locator(selector).count(),Number(c.amendments.includes(n)),c.id+' alteração '+n);
        }
        if(c.lot===198)assert.match(text,/distribuição de usos nas duas plantas diverge/);
        if(c.lot===69)assert.doesNotMatch(text,/27,45 m²|fração O, loja 14/);
      }
      if(c.id==='reservas')for(const s of ['RAN —','Risco de incêndio'])assert(text.includes(s),s);
      if(c.id==='seixal-4233'){
        assert.match(await report.locator('.lp-r-capacity').innerText(),/Lote 27 declarado.*uniu os lotes 26 e 27/);
        assert.equal(await report.locator('a[href*="aviso_aditamento_10_2024.pdf"]').count(),1);
        assert(!text.includes('408 m²'),'O aviso não identifica o lote selecionado.');
      }
      if(c.id==='seixal-4228')assert(!text.includes('10/2024'));
      assert.doesNotMatch(await report.locator('.lp-r-capacity').innerText(),/Cenário (base )?pelo índice global|500\s*m²/);
      await page.evaluate(()=>{window.print=()=>{};});
      await page.locator('#lp-preview-print').click();
      await page.emulateMedia({media:'print'});
      const print=page.locator('#aml-print');
      assert(await print.isVisible());
      assert.match(await print.innerText(),c.expect);
      await print.evaluate(el=>{
        const label=document.createElement('strong');
        label.textContent='Ensaio com fontes parcialmente simuladas · sem validade para o prédio';
        el.prepend(label);
      });
      const pdf=await page.pdf({path:'test-output/piloto-'+c.id+'.pdf',preferCSSPageSize:true,printBackground:true});
      const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
      assert(pages>0);
      results.push({sample:c.id,pt:c.pt,observed:c.observed,pages});
      console.log(c.id,JSON.stringify(c.observed),pages+' página(s)');
    }catch(error){
      problems.push(c.id+' '+JSON.stringify(c.observed)+' '+error.message.slice(0,440));
    }finally{
      await page.emulateMedia({media:'screen'});
      if(await page.locator('#lp-report-preview').isVisible())await page.locator('#lp-preview-close').click();
      if(await page.locator('#lp-report-dialog').isVisible())await page.locator('#lp-report-close').click();
    }
  }
}finally{await h.close();}
await fs.writeFile('test-output/piloto-'+output+'.json',JSON.stringify({checkedAt:new Date().toISOString(),results,problems},null,2));
assert.deepEqual(problems,[]);
assert.equal(results.length,cases.length);
console.log('Pontos com respostas CRUS e camadas indicadas reais. As restantes fontes e imagens são simuladas.');
