// Vigilância legislativa sem IA e sem custos. Compara a dinâmica oficial dos planos da AML no SNIT com o estado
// guardado em data/legislacao/vigilancia-estado.json e lê o sumário diário da 2.ª série do Diário da República.
// Só assinala atos que tocam planos e regulamentos usados pela app (18 concelhos da AML). Uma falha de rede nunca conta
// como alteração.
//   node scripts/vigiar-legislacao.mjs                 compara; termina com código 2 se houver atos novos
//   node scripts/vigiar-legislacao.mjs --write         grava o estado depois de rever e integrar os atos
//   --ate AAAA-MM-DD   ignora atos publicados depois desta data (reprodução e testes)
//   --rss FICHEIRO|URL sumário do DR a ler (por omissão os da 1.ª e 2.ª séries do dia); --sem-dr não lê o DR
//   --visto FICHEIRO   texto com chaves já comunicadas (comentários do issue aberto); essas não se repetem
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const arg=k=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:null;};
const has=k=>process.argv.includes(k);
const file=new URL('../data/legislacao/vigilancia-estado.json',import.meta.url);
const api='https://snit-sgt.dgterritorio.gov.pt/api/Instrument/';
const rssDefault=['https://files.diariodarepublica.pt/rss/serie1.xml','https://files.diariodarepublica.pt/rss/serie2.xml'];
const dtcc={ALCOCHETE:'1502',ALMADA:'1503',AMADORA:'1115',BARREIRO:'1504',CASCAIS:'1105',LISBOA:'1106',LOURES:'1107',MAFRA:'1109',
  MOITA:'1506',MONTIJO:'1507',ODIVELAS:'1116',OEIRAS:'1110',PALMELA:'1508',SEIXAL:'1510',SESIMBRA:'1511','SETÚBAL':'1512',SINTRA:'1111',
  'VILA FRANCA DE XIRA':'1114'};
// PDM, PU, PP, medidas preventivas e PIOT: os tipos cuja dinâmica muda a ficha.
const tipos=[1,6,7,13,10];
const ate=arg('--ate');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();

async function pedir(url,options={},tipo='json'){
  for(let i=0;i<3;i++){
    try{
      const r=await fetch(url,{...options,headers:{'User-Agent':'consulta-de-solo-vigilancia',...options.headers},signal:AbortSignal.timeout(90000)});
      if(r.ok)return tipo==='json'?await r.json():await r.text();
    }catch{}
    await new Promise(r=>setTimeout(r,3000*(i+1)));
  }
  return null;
}
async function lerSnit(){
  const regionsMunicipalities=await pedir(api+'GetRegionsAndMunicipalitiesAsync');
  if(!Array.isArray(regionsMunicipalities))return null;
  const body=JSON.stringify({regionsMunicipalities,regionsMunicipalitiesSelected:Object.values(dtcc),allRegionsMunicipalitiesSelected:false,
    typesSelected:tipos,allTypesSelected:false,statusSelected:1});
  const lista=await pedir(api+'GetInstrumentsAsync',{method:'POST',headers:{'Content-Type':'application/json'},body});
  if(!Array.isArray(lista)||lista.length<150)return null; // resposta parcial: não comparar
  const planos={};
  for(const x of lista){
    const municipios=(x.listMunicipality||[]).map(m=>m.designation).filter(m=>dtcc[m]);
    if(!municipios.length)continue;
    const atos=(x.listDynamic||[]).filter(d=>!ate||String(d.pubDate).slice(0,10)<=ate)
      .map(d=>({id:d.id,data:String(d.pubDate).slice(0,10),tipo:String(d.condition||'').trim(),ato:String(d.pubDR||'').trim(),estado:d.status,url:d.dinLink||null}))
      .sort((a,b)=>a.data.localeCompare(b.data)||a.id-b.id);
    if(!atos.length)continue;
    planos[x.idigt]={tipo:x.type,nome:String(x.name||'').trim(),municipios,atos};
  }
  return planos;
}
// Sumário do DR: só atos de um dos 18 municípios (ou da CCDR/Governo que os nomeiem) sobre planos ou regulamentos urbanísticos.
const temas=/plano diretor|plano de pormenor|plano de urbanizacao|medidas preventivas|normas provisorias|suspensao (parcial )?(do|da|de)|correcao material|artigo 199|area(s)? urbanizave|regulamento (municipal )?(de|da|do) (urbanizacao|edificacao|estacionamento)|rmue|reserva ecologica|reserva agricola|regime juridico (da urbanizacao|dos instrumentos)/;
async function lerDr(){
  const fontes=arg('--rss')?[arg('--rss')]:rssDefault;
  const partes=await Promise.all(fontes.map(f=>f.startsWith('http')?pedir(f,{},'text'):readFileSync(f,'utf8')));
  if(partes.some(x=>!x))return null;
  const xml=partes.join('\n');
  const itens=[...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([,b])=>{
    const tag=t=>(b.match(new RegExp('<'+t+'>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</'+t+'>'))||[])[1]?.trim()||'';
    return {titulo:tag('title'),descricao:tag('description'),url:tag('link')};
  });
  const nomes=Object.keys(dtcc).map(m=>[m,norm(m)]);
  const res=[];
  for(const it of itens){
    const d=norm(it.descricao),emissor=d.slice(0,120);
    if(!temas.test(d))continue;
    const municipio=nomes.find(([,n])=>emissor.includes('municipio de '+n)||emissor.includes('municipio da '+n)||emissor.includes('municipio do '+n))?.[0]
      ||(/^(economia e coesao territorial|ambiente|presidencia do conselho|infraestruturas|habitacao)/.test(d)||/conselho de ministros/.test(norm(it.titulo))
        ?nomes.find(([,n])=>new RegExp('\\b'+n+'\\b').test(d))?.[0]:null);
    // Nome de concelho em frase genérica (por exemplo, Sintra noutro distrito) não basta: exige emissor municipal ou entidade nacional.
    if(municipio)res.push({...it,municipio});
  }
  return {itens:itens.length,relevantes:res};
}
function prioridade(plano,ato){
  const t=norm(ato.tipo);
  if(plano.tipo==='PDM'||plano.tipo==='MP'||/suspens|medidas preventivas|normas provisorias|199/.test(t))return /correcao|retifica/.test(t)?'média':'alta';
  return 'média';
}
const antes=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{planos:{}};
const visto=arg('--visto')&&existsSync(arg('--visto'))?readFileSync(arg('--visto'),'utf8'):'';
const snit=await lerSnit();
if(!snit){console.log('O SNIT não respondeu por completo. Nada foi comparado.');process.exit(1);}
if(has('--write')){
  writeFileSync(file,JSON.stringify({nota:'Último ato conhecido por plano (SNIT). Atualizar com --write depois de rever e integrar os atos novos.',
    geradoEm:new Date().toISOString().slice(0,10),ate:ate||null,planos:snit})+'\n');
  console.log('Estado gravado: '+Object.keys(snit).length+' planos, '+Object.values(snit).reduce((n,p)=>n+p.atos.length,0)+' atos.');
  process.exit(0);
}
const linhas=[];
const chave=k=>'[chave:'+k+']';
const novo=(k,texto)=>{if(!visto.includes(chave(k)))linhas.push(texto+' '+chave(k));};
for(const [id,p] of Object.entries(snit)){
  const a=antes.planos[id];
  const nome=p.tipo+' · '+p.nome+' ('+p.municipios.join(', ')+')';
  if(!a){
    const ult=p.atos.at(-1);
    novo('snit-plano-'+id,'- **Plano novo no SNIT** · '+nome+' · último ato: '+ult.tipo+' '+ult.ato+' de '+ult.data+(ult.url?' · '+encodeURI(ult.url):'')+' · prioridade média');
    continue;
  }
  const conhecidos=new Map(a.atos.map(x=>[x.id,x]));
  for(const x of p.atos){
    const v=conhecidos.get(x.id);
    if(!v)novo('snit-ato-'+x.id,'- **'+x.tipo+'** · '+x.ato+' de '+x.data+' · '+nome+(x.url?' · '+encodeURI(x.url):'')+' · prioridade '+prioridade(p,x));
    else if(v.estado!==x.estado)novo('snit-estado-'+x.id+'-'+x.estado,'- **Mudança de estado no SNIT** ('+v.estado+' → '+x.estado+'; 1 = em vigor) · '+x.tipo+' '+x.ato+' · '+nome+' · prioridade alta');
  }
}
for(const [id,a] of Object.entries(antes.planos))if(!snit[id])
  novo('snit-saiu-'+id,'- **Plano deixou de constar como em vigor no SNIT** · '+a.tipo+' · '+a.nome+' ('+a.municipios.join(', ')+') · prioridade alta');
let dr=null;
if(!has('--sem-dr')){
  dr=await lerDr();
  if(dr)for(const it of dr.relevantes)
    novo('dr-'+it.titulo.replace(/\s+-\s+Diário.*$/,'').replace(/\W+/g,'-'),'- **DR** · '+it.municipio+' · '+it.titulo.replace(/\s+/g,' ')+' · '+it.descricao.slice(0,220).replace(/\s+/g,' ')+' · '+it.url);
}
console.log(['## Vigilância legislativa da AML',
  'SNIT: '+Object.keys(snit).length+' planos em vigor comparados com o estado de '+(antes.geradoEm||'—')+(antes.ate?' (atos até '+antes.ate+')':'')+'.',
  'DR: '+(dr?dr.itens+' atos no sumário lido, '+dr.relevantes.length+' sobre planos ou regulamentos da AML.':(has('--sem-dr')?'não lido.':'sumário sem resposta.')),
  '',linhas.length?linhas.join('\n'):'Sem atos novos.',
  '',linhas.length?'Rever cada ato contra os artigos que a app usa (data/legislacao/vigencia-pdm-aml.json). Depois de integrar: `node scripts/vigiar-legislacao.mjs --write`.':''
].join('\n'));
process.exit(linhas.length?2:0);
