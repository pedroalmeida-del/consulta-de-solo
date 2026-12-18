const {chromium,devices}=require('playwright');
const [,,geo,out,dev]=process.argv;
(async()=>{
 const b=await chromium.launch();
 const ctx=dev==='m'?await b.newContext({...devices['iPhone 13']}):await b.newContext({viewport:{width:1440,height:900}});
 const p=await ctx.newPage(); const errs=[];
 p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,200))});
 const t0=Date.now();
 await p.goto('https://pedroalmeida-del.github.io/consulta-de-solo/',{waitUntil:'networkidle',timeout:90000}).catch(e=>console.log('goto',e.message));
 await p.screenshot({path:out+'-0entrada.png'});
 if(geo){
  await p.setInputFiles('#lp-import-file',geo);
  // wait for results
  await p.waitForFunction(()=>{const r=document.querySelector('#aml-area-results');return r&&r.innerText.length>300&&!/A consultar|A analisar|A calcular|A verificar/.test(r.innerText)},{timeout:150000}).catch(e=>console.log('wait',e.message));
  await p.waitForTimeout(4000);
  console.log('tempo resultado s',(Date.now()-t0)/1000);
  await p.screenshot({path:out+'-1ecra.png'});
  // full panel: remove overflow
  await p.addStyleTag({content:'.panel{overflow:visible!important;max-height:none!important;height:auto!important}html,body{overflow:visible!important;height:auto!important}'});
  await p.screenshot({path:out+'-2completo.png',fullPage:true});
  const txt=await p.evaluate(()=>document.querySelector('#aml-area-results')?.innerText||'');
  require('fs').writeFileSync(out+'-resultado.txt',txt);
 }
 console.log('erros',errs.slice(0,5));
 await b.close();
})();
