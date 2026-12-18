const {chromium}=require('playwright');
const urls=JSON.parse(require('fs').readFileSync('drurls.json')).filter(u=>/\d$/.test(u));
(async()=>{
 const b=await chromium.launch(); const out=[];
 const q=[...urls]; 
 async function w(){ const ctx=await b.newContext({userAgent:'consulta-de-solo-doc-collector'}); const p=await ctx.newPage();
  while(q.length){const u=q.shift(); let r={url:u};
   try{ await p.goto(u,{timeout:45000,waitUntil:'domcontentloaded'});
     const m=u.match(/\/(\d+(?:-[A-Za-z])?)-(\d{4})-\d+$/); r.want=m?m[1]+'/'+m[2]:''; await p.waitForFunction(w=>document.body.innerText.includes(w),r.want,{timeout:45000});
     const t=await p.evaluate(()=>document.body.innerText); const i=t.indexOf(r.want); r.text=t.slice(Math.max(0,i-120),i+260).replace(/\s+/g,' '); r.ok=true;
   }catch(e){r.err=String(e).slice(0,100)}
   out.push(r);}
  await ctx.close();}
 await Promise.all([w(),w(),w(),w()]); await b.close();
 require('fs').writeFileSync('drres.json',JSON.stringify(out,null,1));
})();
