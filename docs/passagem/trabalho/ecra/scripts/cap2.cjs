const {chromium,devices}=require('playwright');
const [,,geo,out,dev]=process.argv;
(async()=>{
 const b=await chromium.launch();
 const ctx=dev==='m'?await b.newContext({...devices['iPhone 13']}):await b.newContext({viewport:{width:1440,height:900}});
 const p=await ctx.newPage();
 await p.goto('https://pedroalmeida-del.github.io/consulta-de-solo/',{waitUntil:'networkidle',timeout:90000});
 await p.setInputFiles('#lp-import-file',geo);
 await p.waitForFunction(()=>{const r=document.querySelector('#aml-area-results');return r&&r.innerText.length>300&&!/A consultar|A analisar|A calcular|A verificar/.test(r.innerText)},{timeout:150000}).catch(e=>console.log('wait',e.message));
 await p.waitForTimeout(3000);
 const t0=Date.now();
 await p.getByRole('button',{name:/Simular e gerar/}).first().click();
 await p.waitForTimeout(6000);
 await p.screenshot({path:out+'-3ficha.png'});
 await p.addStyleTag({content:'.panel,*{max-height:none!important}html,body{overflow:visible!important;height:auto!important}'});
 await p.screenshot({path:out+'-4fichacompleta.png',fullPage:true});
 if(process.argv[5]){await p.getByRole('button',{name:/Ver a ficha/}).click();await p.waitForTimeout(8000);await p.screenshot({path:out+'-5relatorio.png',fullPage:true});}
 const txt=await p.evaluate(()=>document.body.innerText);
 require('fs').writeFileSync(out+'-ficha.txt',txt);
 // try to generate: click any button with gratis / Gerar
 const btns=await p.$$eval('button',bs=>bs.filter(x=>x.offsetParent).map(x=>x.innerText.trim()).filter(Boolean));
 console.log(btns.slice(0,60).join(' | '));
 await b.close();
})();
