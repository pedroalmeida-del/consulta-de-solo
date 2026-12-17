import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const html=fs.readFileSync('index.html','utf8');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'laplace-point-'));
const leafletTag=html.match(/<script src="(https:[^"]+leaflet\.min\.js)"[^>]*integrity="sha512-([^"]+)"[^>]*><\/script>/);
assert(leafletTag,'Pinned Leaflet script missing');
const leaflet=execFileSync('curl',['--fail','--silent','--show-error','--location','--max-time','35',leafletTag[1]],{maxBuffer:2*1024*1024});
assert.equal(createHash('sha512').update(leaflet).digest('base64'),leafletTag[2],'Leaflet integrity');
fs.writeFileSync(path.join(temp,'leaflet.min.js'),leaflet);
const leafletStyle=html.match(/<link\b[^>]*href="(https:[^"]+leaflet\.min\.css)"[^>]*integrity="sha512-([^"]+)"[^>]*>/);
assert(leafletStyle,"Pinned Leaflet stylesheet missing");
const css=execFileSync("curl",["--fail","--silent","--show-error","--location","--max-time","35",leafletStyle[1]],{maxBuffer:2*1024*1024});
assert.equal(createHash("sha512").update(css).digest("base64"),leafletStyle[2],"Leaflet CSS integrity");
fs.writeFileSync(path.join(temp,"leaflet.min.css"),css);

const stub=String.raw`
window.__testErrors=[];
window.addEventListener("error",e=>{if(e.error)window.__testErrors.push(String(e.error.stack||e.error));});
const oldError=console.error;console.error=(...args)=>{if(args[0]==="AML tools:")window.__testErrors.push(args.map(String).join(" "));oldError.apply(console,args);};
const originalMap=L.map;L.map=function(...args){const result=originalMap.apply(this,args);window.__testMap=result;return result;};
L.TileLayer.prototype.createTile=function(){const c=document.createElement("canvas");c.width=256;c.height=256;return c;};
window.fetch=async (input,opts={})=>{
 if(opts.signal?.aborted)throw new DOMException("Aborted","AbortError");
 const url=new URL(typeof input==="string"?input:input.url,location.href);
 const result={type:"FeatureCollection",features:[],links:[],layers:[],records:[],sources:[],candidates:[],rules:[],municipalities:{}};
 const polygon=(x,y)=>({type:"Polygon",coordinates:[[[x-.0005,y-.0005],[x+.0005,y-.0005],[x+.0005,y+.0005],[x-.0005,y+.0005],[x-.0005,y-.0005]]]});
 const bbox=url.searchParams.get("bbox")?.split(",").map(Number),x=bbox?(bbox[0]+bbox[2])/2:-8.9,y=bbox?(bbox[1]+bbox[3])/2:38.57;
 // Limites dos PP e PU (SNIT): polígonos fictícios longe dos pontos de teste, no número mínimo que a app exige.
 if(/aml-p[pu]-limites\.geojson$/.test(url.pathname))result.features=Array.from({length:100},(_,i)=>({type:"Feature",geometry:polygon(i,0),properties:{idigt:-1-i,nome:"Plano fictício"}}));
 if(url.pathname.endsWith("/collections/crus/items"))result.features=[{type:"Feature",geometry:polygon(x,y),properties:{municipio:"Palmela",classe_2021:"Solo Urbano",categoria_2021:"Espaço Habitacional",designacao_no_plano:x< -8.89?"Espaços habitacionais - tipo H1":"Espaços habitacionais - tipo H2",data_pub_origem:"2026-08-10",situacao_pdm:"Vigente"}}];
 if(x> -8.93&&x< -8.91){
  if(url.pathname.endsWith("/collections/crus/items"))result.numberMatched=2;
  if(url.pathname.endsWith("/collections/municipios/items")){
   result.features=[{type:"Feature",geometry:polygon(x,y),properties:{municipio:"Concelho incompleto"}}];
   result.numberMatched=2;
  }
 }
 if(url.pathname.endsWith("/collections/srup_ren_areal/items")&&x> -8.89)result.features=[{type:"Feature",geometry:polygon(x,y),properties:{tipo:"REN fictícia"}}];
 result.numberMatched??=result.features.length;
 return new Response(JSON.stringify(result),{status:200,headers:{"Content-Type":"application/json"}});
};
`;
const actions=String.raw`
(async()=>{
 const $=id=>document.getElementById(id);
 const wait=async(fn,label)=>{for(let i=0;i<80;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}throw Error("Timeout: "+label);};
 const check=(v,label)=>{if(!v)throw Error(label);};
 try{
 check(window.__testMap,"map initialized");
 const click=(lat,lng)=>window.__testMap.fire("click",{latlng:L.latLng(lat,lng)});
 click(38.57,-8.90);
 await wait(()=>!$("lp-point-quick").hidden&&$("lp-pq-zone").textContent.includes("H1"),"point classification");
 await wait(()=>$("lp-pq-status").textContent.includes("Potencial"),"point summary");
 check($("lp-pq-area").hidden&&!$("lp-point-quick").textContent.includes("Área em m²"),"manual area is not on the main panel");
 check(!$("lp-point-quick").textContent.includes("Análise só do ponto.")||$("lp-pq-define").querySelector(".lp-pq-point-note"),"point-only note lives in the secondary action");
 check([...$("lp-point-quick").querySelectorAll(".lp-pq-actions>button,.lp-pq-actions>details>summary")].length===2,"one primary and one secondary action");
 $("lp-pq-area").value="1000";$("lp-pq-area").dispatchEvent(new Event("input",{bubbles:true}));
 await wait(()=>$("lp-pq-capacity").textContent.includes("500 m²"),"live area scenario");
 check(!document.querySelector(".panel").classList.contains("lp-parcel-mode"),"must not require drawing");
 $("lp-pq-pdf").click();check($("lp-report-dialog").open,"PDF dialog opens");
 check($("lp-report-area").value==="1000","area prefilled");
 $("lp-report-form").requestSubmit();
 await wait(()=>$("lp-report-preview").open,"report preview");
 check($("lp-preview-content").textContent.includes("Área indicada (não delimitada)"),"point report");
 check($("lp-preview-content").textContent.includes("500 m²"),"scenario in report");
 $("lp-preview-close").click();
 click(38.57,-8.92);
 await wait(()=>$("out").textContent.includes("Limite administrativo CAOP não confirmado"),"truncated CRUS and CAOP responses");
 check($("out").textContent.includes("A fonte CRUS devolveu uma resposta incompleta"),"partial response has a specific explanation");
 check($("lp-pq-zone").textContent.includes("Classificação do solo não confirmada"),"truncated CRUS cannot identify the class");
 check(!$("out").textContent.includes("Concelho incompleto"),"truncated CAOP cannot identify the municipality");
 $("lp-pq-area").value="1000";$("lp-pq-area").dispatchEvent(new Event("input",{bubbles:true}));
 check(!$("lp-pq-capacity").textContent.includes("500 m²"),"truncated CRUS suppresses automatic scenario");
 click(38.57,-8.88);
 await wait(()=>$("lp-pq-zone").textContent.includes("H2"),"new location");
 check($("lp-pq-area").value==="","new point resets area");
 await wait(()=>$("lp-local")?.querySelector('[data-layer="here-renv"]')?.textContent.includes("REN — área vetorial"),"restriction in local layers");
 check($("lp-local").previousElementSibling===$("lp-cad-offer")&&$("lp-local").nextElementSibling.matches(".lp-mini-label"),"local layers between cadastre and location");
 check(!$("lp-point-quick").querySelector('[data-layer="here-renv"]'),"no duplicate REN control in summary");
 $("lp-pq-area").value="1000";$("lp-pq-area").dispatchEvent(new Event("input",{bubbles:true}));
 check(!$("lp-pq-capacity").textContent.includes("650 m²"),"restriction suppresses automatic scenario");
 check(!window.__testErrors.length,window.__testErrors.join("; "));
 document.body.dataset.pointTest="passed";
 }catch(e){document.body.dataset.pointTest="failed";document.body.dataset.pointError=String(e.stack||e);document.body.dataset.pointState=JSON.stringify({status:$("lp-pq-status")?.textContent,zone:$("lp-pq-zone")?.textContent,capacity:$("lp-pq-capacity")?.textContent,errors:window.__testErrors});}
})();
`;
const fixture=html.replace(leafletStyle[0],'<link rel="stylesheet" href="leaflet.min.css">').replace(/<link[^>]*https?:\/\/[^>]*>/gi,'').replace(leafletTag[0],'<script src="leaflet.min.js"></script><script>'+stub+'</script>').replace(/<script src="https:[^"]+leaflet\.vectorgrid[^>]*><\/script>/,'').replace('</body>','<script>'+actions+'</script></body>');
const input=path.join(temp,'point.html');fs.writeFileSync(input,fixture);
const output=execFileSync(process.env.CHROME_BIN||'google-chrome',['--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--virtual-time-budget=10000','--dump-dom',pathToFileURL(input).href],{encoding:'utf8',timeout:60000,maxBuffer:12*1024*1024});
assert(output.includes('data-point-test="passed"'),output.match(/<body[^>]*>/)?.[0]||'full page point test failed');
console.log('Full application point test passed: startup, area, preview, truncated CRUS and CAOP, new point and REN restriction (mock data).');

if(process.env.LP_VISUAL_TEST==="1"){
 const {chromium}=await import("playwright");
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const dest=path.resolve("test-output");fs.mkdirSync(dest,{recursive:true});
  for(const [name,viewport] of [["desktop",{width:1440,height:1000}],["mobile",{width:390,height:844}]]){
   const page=await browser.newPage({viewport,deviceScaleFactor:1});
   await page.goto(pathToFileURL(input).href,{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>["passed","failed"].includes(document.body.dataset.pointTest),{},{timeout:20000});
   const state=await page.evaluate(()=>({test:document.body.dataset.pointTest,error:document.body.dataset.pointError||"",width:innerWidth,scrollWidth:document.documentElement.scrollWidth,quick:!!document.querySelector("#lp-point-quick:not([hidden])"),dialog:document.querySelector("#lp-report-preview")?.open,main:document.querySelector(".panel")?.getBoundingClientRect().width,zone:document.querySelector("#lp-pq-zone")?.textContent,overflow:[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+2&&!e.closest("#map");}).slice(0,8).map(e=>({tag:e.tagName,id:e.id,cls:String(e.className).slice(0,120),right:e.getBoundingClientRect().right}))}));
   assert.equal(state.test,"passed",name+" "+state.error);
   assert(state.scrollWidth<=state.width+1,name+" horizontal overflow "+JSON.stringify(state));
   assert(state.quick&&!state.dialog&&state.main>0,name+" missing functional panel");
   // Scroll to the decision first: test the actual point summary, not an empty landing page.
   await page.locator("#lp-point-quick").scrollIntoViewIfNeeded();
   await page.screenshot({path:path.join(dest,"frontend-"+name+".png")});
   await page.locator("#lp-pq-pdf").click();
   await page.locator("#lp-report-form").evaluate(form=>form.requestSubmit());
   await page.waitForFunction(()=>document.querySelector("#lp-report-preview")?.open,{},{timeout:20000});
   const modal=await page.locator("#lp-report-preview").boundingBox();assert(modal&&modal.x>=-1&&modal.x+modal.width<=viewport.width+1,name+" PDF dialog exceeds viewport");
   await page.screenshot({path:path.join(dest,"frontend-"+name+"-pdf.png")});
   console.log("Visual test "+name+" "+JSON.stringify(state));
   await page.close();
  }
 }finally{await browser.close();}
}
