// Testes do motor único de capacidade e programa (bloco LP_MOTOR do index.html) com a tabela única do estacionamento.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const block=html.slice(html.indexOf('// LP_MOTOR_START'),html.indexOf('// LP_MOTOR_END'));
assert.ok(block.length>1000,'bloco LP_MOTOR em falta');
const ctx=vm.createContext({});vm.runInContext(block+';this.lpMotor=lpMotor;',ctx);
const M=ctx.lpMotor,tab=JSON.parse(fs.readFileSync(new URL('../data/aml-estacionamento.json',import.meta.url),'utf8')).concelhos;
const row=(t,k)=>t.rows.find(r=>r[0].startsWith(k))?.[1];
// Teto: índice, implantação × pisos e o menor dos dois
let t=M.teto({indice:['IBU',.55],ocupacao:.35,pisos:4,densidade:45,usos:['habitacao'],basis:'Art. 26.º'},1200,'Habitação');
assert.equal(t.total,660);assert.equal(t.fogos,5);assert.equal(t.limit,'o índice');assert.equal(row(t,'Construção por implantação'),'1680 m²');
// Uso fora da regra não dá cenário
assert.equal(M.teto({indice:['Iu',.6],usos:['industria / logistica'],basis:'x'},1200,'Habitação'),null);
// Só implantação e volume: há resposta, sem área de construção inventada
t=M.teto({ocupacao:.5,volumetrico:8,impermeabilizacao:.75,usos:['industria / logistica'],basis:'Art. 36.º-B'},1200,'Indústria / logística');
assert.equal(t.total,null);assert.equal(t.implantacao,600);assert.equal(row(t,'Impermeabilização máxima'),'900 m²');assert.equal(t.volume,9600);assert.match(t.limit,/não fixa índice/);
// Teto de implantação, fogos máximos e ocupação por escalão de área
t=M.teto({ocupacao:.4,implMax:250,pisos:2,fogosMax:2,usos:['habitacao'],basis:'Art. 10.º'},1200,'Habitação');
assert.equal(t.implantacao,250);assert.equal(t.total,500);assert.equal(t.fogos,2);
t=M.teto({ocupacaoPorArea:[[2000,.6],[null,.5]],pisos:2,usos:['industria / logistica'],basis:'Art. 13.º'},1200,'Indústria / logística');assert.equal(t.total,1440);
t=M.teto({ocupacaoPorArea:[[2000,.6],[null,.5]],pisos:2,usos:['industria / logistica'],basis:'Art. 13.º'},3000,'Indústria / logística');assert.equal(t.total,3000);
t=M.teto({areaMax:350,pisos:2,usos:['habitacao'],basis:'Art. 43.º'},5000,'Habitação');assert.equal(t.total,350);
assert.match(M.teto({ocupacao:.6,volumetrico:6,recomendacao:true,usos:['industria / logistica'],basis:'Art. 33.º'},1200,'Indústria / logística').note,/recomendação/);
// Envolvente: pisos declarados, nunca acima do teto da regra
assert.deepEqual({...M.provavel({ocupacao:.5,pisos:4,usos:['habitacao']},1000,6)},{pisos:4,limitado:true,implantacao:500,total:2000});assert.equal(M.provavel({ocupacao:.5,usos:['habitacao']},1000,6).total,null);
assert.equal(M.provavel(null,1000,3,8).total,null);assert.equal(M.provavel(null,1000,0),null);
// Zonas: soma só com todas as respostas
let z=M.zonas([{nome:'Verde',area:992,zero:true},{nome:'EH2',area:208,teto:M.teto({indice:['IBU',.5],usos:['habitacao'],basis:'x'},208,'Habitação')}]);
assert.equal(z.total,104);assert.equal(z.complete,true);
z=M.zonas([{nome:'Verde',area:992,zero:true},{nome:'Consolidado',area:208}]);assert.equal(z.complete,false);assert.match(z.rows.at(-1)[1],/falta a resposta de 1 zona/);
assert.equal(M.zonas([{nome:'A',area:1},{nome:'B',area:2}]),null);
z=M.zonas([{nome:'Verde',area:500,zero:true},{nome:'Lot',area:700,teto:M.teto({indice:['IE',.5],loteamento:true,usos:['habitacao'],basis:'x'},700,'Habitação')}]);assert.equal(z.total,0);assert.equal(z.complete,false);assert.match(z.rows[1][1],/só em loteamento/);
// Programa nunca excede a área dos fogos
{const q=M.programa({abc:300,eficiencia:1,mix:{T4:.5,T1:.5},areas:{T4:150,T1:50}});assert.ok(q.areaFogos<=300,'programa acima da área');}
// Estacionamento: lugares por fogo, casos conferidos pelas duas auditorias da tabela
const perFogo=(s,o)=>{const b=M.banda(tab[s],o);if(!b)return null;return typeof b.privados==='object'?b.privados[o.zona||'D']:b.privados;};
const casos=[['setubal',{area:240,tipo:'unifamiliar'},2],['setubal',{area:120,tipo:'unifamiliar'},2],['seixal',{area:100},1.5],['seixal',{area:130},2.5],['palmela',{},2],['vila-franca-de-xira',{area:100},2],['vila-franca-de-xira',{area:200},2.5],['vila-franca-de-xira',{area:350},3],['odivelas',{t:'T2',area:90,tipo:'multifamiliar'},1.5],['odivelas',{t:'T4',area:135,tipo:'multifamiliar'},2.5],['odivelas',{t:'T4',area:115,tipo:'coletiva'},2],['odivelas',{t:'T2',area:70,tipo:'multifamiliar'},1.5],['odivelas',{area:140,tipo:'multifamiliar'},2.5],['cascais',{t:'T2'},2],['cascais',{t:'T5'},4],['lisboa',{t:'T3',zona:'A'},1],['sesimbra',{},1.5],['moita',{tipo:'unifamiliar',area:100},1],['loures',{t:'T2'},1.5],['sintra',{t:'T3',tipo:'coletiva'},3],['amadora',{area:100,t:'T2'},2],['amadora',{area:200,t:'T3'},3],['amadora',{area:100,t:'T4'},3],['mafra',{area:120,t:'T4'},2],['lisboa',{t:'T2',area:160,zona:'B'},1.25],['almada',{area:100,t:'T4'},2],['mafra',{tipo:'unifamiliar',area:100},1],['almada',{area:120,t:'T2'},1],['montijo',{t:'T4'},2],['barreiro',{},1],['alcochete',{},1.25],['oeiras',{tipo:'unifamiliar'},1]];
for(const [s,o,e] of casos)assert.equal(perFogo(s,o),e,s+' '+JSON.stringify(o));
assert.equal(Object.keys(tab).length,18);
for(const [s,c] of Object.entries(tab)){assert.ok(c.habitacao.length,s);for(const b of c.habitacao)assert.ok(b.artigo,s+' sem artigo');}
// Amadora (Declaração 85/2003): 2 lugares por fogo na habitação coletiva (3 com mais de 150 m² ou T4 ou maior); público só em loteamento
let l=M.lugares(tab.amadora,{fogos:[{t:'T2',area:95,n:8},{t:'T4',area:135,n:2}]});assert.equal(l.privados,22);assert.equal(l.publicos,0);
l=M.lugares(tab.amadora,{fogos:[{t:'T2',area:95,n:8}],loteamento:true});assert.equal(l.total,32);
// Setúbal: 1,5 por T2 mais 20 % de público; Palmela: público incluído; Alcochete: por 100 m² de construção; Lisboa sem zona: intervalo
l=M.lugares(tab.setubal,{fogos:[{t:'T2',area:95,n:10}]});assert.equal(l.privados,15);assert.equal(l.publicos,3);
l=M.lugares(tab.palmela,{fogos:[{t:'T2',area:95,n:10}]});assert.equal(l.total,20);assert.ok(l.notas.some(x=>/incluídos/.test(x)));
l=M.lugares(tab.alcochete,{fogos:[{t:'T2',area:100,n:10}]});assert.equal(l.privados,13);
// Por m² de construção: divisor da regra (Oeiras 1,2 por 80 m²) e área do fogo convertida em ABC pela eficiência
l=M.lugares(tab.oeiras,{fogos:[{t:'T2',area:95,n:10}],eficiencia:.82});assert.equal(l.privados,18);assert.equal(l.porArea,true);
l=M.lugares(tab.lisboa,{fogos:[{t:'T2',area:95,n:10}]});assert.equal(l.privados,7);assert.equal(l.privadosMax,10);
assert.equal(M.lugares(tab.lisboa,{fogos:[{t:'T2',area:95,n:10}],zona:'B'}).privados,9);
assert.equal(M.lugares(null,{fogos:[{t:'T2',n:1}]}),null);
// Programa: a área, a densidade e o estacionamento limitam os fogos
const areas={T0:50,T1:70,T2:95,T3:115,T4:135};
let p=M.programa({abc:1000,mix:{T2:1},areas,conc:tab.setubal});assert.equal(p.fogos,8);assert.equal(p.limite,'a área de construção');assert.equal(p.estacionamento.privados,12);
p=M.programa({abc:1000,mix:{T2:1},areas,fogosDensidade:5,conc:tab.setubal});assert.equal(p.fogos,5);assert.match(p.limite,/densidade/);
p=M.programa({abc:1000,mix:{T2:1},areas,implantacao:150,caves:1,m2Lugar:30,conc:tab.setubal});assert.equal(p.lugaresPossiveis,5);assert.equal(p.fogos,3);assert.match(p.limite,/estacionamento/);
p=M.programa({abc:2000,mix:{T1:.2,T2:.4,T3:.3,T4:.1},areas,conc:tab.cascais});assert.equal(p.porTipologia.reduce((s,f)=>s+f.n,0),p.fogos);assert.ok(p.areaFogos<=2000*.82+1);
assert.equal(M.programa({abc:0,mix:{T2:1},areas}),null);assert.match(p.aviso,/Não determina os fogos autorizados/);
// Afastamento uniforme: corta a implantação só quando sobra área; com 0 m² avisa e não altera o cálculo
{const c={ocupacaoPorArea:[[2000,.6],[null,.5]],afastamento:5,pisos:2,usos:['industria / logistica'],basis:'Art. 13.º'};
 let x=M.teto(c,1200,'Indústria / logística',{util:600});assert.equal(x.implantacao,600);assert.equal(x.total,1200);assert.match(row(x,'Implantação dentro dos afastamentos'),/600 m²/);assert.match(x.limit,/sobra dos afastamentos/);
 x=M.teto(c,1200,'Indústria / logística',{util:900});assert.equal(x.implantacao,720);assert.equal(row(x,'Implantação dentro dos afastamentos'),undefined);
 x=M.teto(c,1200,'Indústria / logística',{util:0});assert.equal(x.implantacao,720);assert.equal(x.total,1440);assert.match(row(x,'Implantação dentro dos afastamentos'),/salvo/);
 x=M.teto(c,1200,'Indústria / logística');assert.equal(x.total,1440);}
// Área mínima do prédio, área em REN fora da base e alternativa pela faixa junto à via
{const c={indice:['IE',.1],areaMinPredio:20000,usos:['outro / a definir'],basis:'Art. 50.º'};assert.equal(M.teto(c,19999,'Outro / a definir'),null);assert.equal(M.teto(c,20000,'Outro / a definir').total,2000);
 const r={indice:['IE',.5],ocupacao:.3,usos:['habitacao'],basis:'Art. 70.º'};let x=M.teto({...r,areaExcluida:400},1200,'Habitação');assert.equal(x.total,400);assert.match(row(x,'Área em REN'),/400 m²/);assert.match(row(x,'Área que conta'),/800 m²/);
 assert.equal(M.teto({...r,areaExcluida:1190},1200,'Habitação'),null);assert.equal(M.teto(r,1200,'Habitação').total,600);
 x=M.teto({indice:['IC',.5],faixa:{indice:.75,profundidade:30},usos:['habitacao'],basis:'Art. 62.º'},1200,'Habitação');assert.equal(x.total,600);assert.match(row(x,'Alternativa pela faixa'),/22,5 m² por metro de frente.*até 900 m²/);}
// Simulador da página «Ficha PDF» (bloco LP_SIM): contas puras sobre o motor
{const sim=html.slice(html.indexOf('// LP_SIM_START'),html.indexOf('// LP_SIM_END'));assert.ok(sim.length>1000,'bloco LP_SIM em falta');
 const c2=vm.createContext({});vm.runInContext(block+';'+sim+';this.S={lpSimCompute,lpSimRows,lpSimLimit,lpSimAssumed,lpSimAreas,M:lpMotor};',c2);const S=c2.S;
 const base={abcMax:599,implRegra:null,pisosMax:4,fogosMax:null,area:1199};
 let r=S.lpSimCompute(base,{t:'T2',pisos:4,caves:1,impl:.3},tab.loures);
 assert.equal(Math.round(r.abc),599);assert.equal(r.reduced,false);assert.equal(r.p.fogos,5);assert.equal(r.p.estacionamento.privados,8);assert.equal(r.p.estacionamento.publicos,2);assert.equal(r.p.lugaresPossiveis,10,"35 m² por lugar");
 assert.equal(r.min,3);assert.equal(r.max,9,'o máximo é com T0');
 // Quadro por tipologia: T0 a T4, lugares por fogo pela regra (Loures: 1 em T0/T1, 1,5 em T2/T3, 2 em T4, mais 20 % de públicos)
 assert.equal(r.porTipo.map(x=>x.t).join(),'T0,T1,T2,T3,T4');assert.equal(r.porTipo.map(x=>x.porFogo.lo).join(),'1,1,1.5,1.5,2');assert.ok(Math.abs(r.porTipo[2].porFogo.pub-.3)<1e-9);
 assert.equal(r.porTipo.map(x=>x.fogos).join(),'9,7,5,4,3');assert.match(S.lpSimRows(r,{t:'T2',pisos:4,caves:1,impl:.3},base).find(x=>x[0]==='Lugares que a regra pede por fogo')[1],/^T0: 1 \+ 0,2 públ\. · T1: 1 \+ 0,2 públ\. · T2: 1,5 \+ 0,3 públ\./);
 // Mistura com mais fogos: o mesmo número que T0, com fogos maiores enquanto cabem na área e nos lugares
 {const m=S.lpSimCompute(base,{t:'M',pisos:4,caves:1,impl:.3},tab.loures);assert.equal(m.p.fogos,9);assert.ok(m.p.areaFogos<=599*.82+1e-6);assert.ok(m.p.porTipologia.some(f=>f.t!=='T0'&&f.n>0),'sobe tipologias');assert.ok(m.p.estacionamento.privados<=m.p.lugaresPossiveis);
  // Estacionamento apertado: a mistura nunca passa os lugares que cabem
  const q=S.lpSimCompute({abcMax:2000,implRegra:200,pisosMax:10,area:400},{t:'M',pisos:10,caves:1,impl:.3},tab.cascais),q0=S.lpSimCompute({abcMax:2000,implRegra:200,pisosMax:10,area:400},{t:'T0',pisos:10,caves:1,impl:.3},tab.cascais);
  assert.equal(q.p.fogos,q0.p.fogos);assert.ok(q.p.estacionamento.privados<=q.p.lugaresPossiveis);assert.match(S.lpSimAssumed(q,{t:'M',pisos:10,caves:1,impl:.3},{implRegra:200,pisosMax:10}),/^Assumido: mistura com mais fogos \(\d+ T/);}
 // Em loteamento valem as bandas da Portaria (Moita: T2 1,5 e T4 2), fora dele a regra geral (1 por fogo)
 assert.equal(S.M.banda(tab.moita,{t:'T4',area:135,tipo:'coletiva',loteamento:true}).privados,2);assert.equal(S.M.banda(tab.moita,{t:'T4',area:135,tipo:'coletiva'}).privados,1);
 // Odivelas chama «multifamiliar» à habitação coletiva: o simulador (coletiva) tem de encontrar a regra
 assert.equal(S.lpSimCompute(base,{t:'T2',pisos:4,caves:1,impl:.3},tab.odivelas).p.estacionamento.privados,8);assert.equal(S.lpSimLimit(r,{caves:1}),'a área de construção.');
 // Sem tabela do estacionamento, a frase diz que o estacionamento não foi verificado e a linha diz porquê
 {const q=S.lpSimCompute(base,{t:'T2',pisos:4,caves:1,impl:.3},null);assert.equal(q.p.fogos,5);assert.equal(S.lpSimLimit(q,{caves:1}),'a área de construção; o estacionamento não foi verificado.');assert.match(S.lpSimRows(q,{t:'T2',pisos:4,caves:1,impl:.3},{...base,parkWhy:'falha'}).find(x=>x[0]==='Lugares exigidos')[1],/não foi possível ler a tabela/);}
 // Um piso com 30 % de implantação fica abaixo do teto: o cenário é do utilizador
 r=S.lpSimCompute(base,{t:'T2',pisos:1,caves:1,impl:.3},tab.loures);assert.equal(Math.round(r.abc),360);assert.equal(r.reduced,true);assert.equal(r.p.fogos,3);
 // Sem caves, os lugares à superfície não são simulados: não se apresenta 0 fogos, diz-se o que falta
 r=S.lpSimCompute(base,{t:'T2',pisos:4,caves:0,impl:.3},tab.loures);assert.equal(r.p.fogos,5);assert.equal(r.p.lugaresPossiveis,null);assert.match(S.lpSimLimit(r,{caves:0}),/^a área de construção; sem caves, os lugares teriam de caber à superfície, o que não é simulado\.$/);
 // Terreno pequeno com muita construção: o estacionamento limita e a frase compara com os outros limites
 {const q=S.lpSimCompute({abcMax:2000,implRegra:200,pisosMax:10,fogosMax:12,area:400},{t:'T2',pisos:10,caves:1,impl:.3},tab.loures);assert.ok(q.p.fogos<12);assert.match(S.lpSimLimit(q,{caves:1}),/^o estacionamento\. Com 1 cave cabem \d+ lugares; sem o estacionamento caberiam 12 fogos, mas só há lugar para os carros de \d+\. Mais caves/);
  // O número de caves é a alavanca: mais caves, mais fogos, até outro limite
  assert.ok(q.porCaves.length===3&&q.porCaves[0][1]<q.porCaves[2][1],'fogos crescem com as caves');assert.match(S.lpSimRows(q,{t:'T2',pisos:10,caves:1,impl:.3},{abcMax:2000,implRegra:200,pisosMax:10}).find(x=>/consoante as caves/.test(x[0]))[1],/^1 cave: \d+ fogos · 2 caves: \d+ fogos · 3 caves: \d+ fogos/);
  // Cave pela impermeabilização da regra quando a fixa
  const w=S.lpSimCompute({abcMax:2000,implRegra:200,caveRegra:280,pisosMax:10,area:400},{t:'T2',pisos:10,caves:1,impl:.3},tab.loures);assert.equal(w.caveArea,280);assert.equal(w.p.lugaresPossiveis,8);}
 // Estacionamento por m² de construção (Oeiras): o estacionamento limita a área, não o número de fogos
 {const o=S.lpSimCompute({abcMax:3000,implRegra:300,pisosMax:10,area:500},{t:'T2',pisos:10,caves:1,impl:.3},tab.oeiras);assert.equal(o.p.estacionamento.porArea,true);assert.match(S.lpSimLimit(o,{caves:1}),/por m² de construção/);}
 // Zona a zona: os fogos só se somam quando todas as zonas somadas os fixam; os pisos ficam pelo menor máximo
 {const t=(total,fogos,pisos)=>({total,fogos,pisos,limit:'o índice',implantacao:null}),z=(a,b)=>S.M.zonas([{nome:'A',area:100,teto:a},{nome:'B',area:100,teto:b}],'Habitação');
  assert.equal(z(t(100,2,2),t(200,3,4)).fogos,5);assert.equal(z(t(100,2,2),t(200,3,4)).pisos,2);assert.equal(z(t(100,null,null),t(200,null,3)).fogos,null);assert.equal(z(t(100,null,null),t(200,null,3)).pisos,3);assert.equal(z(t(100,2,2),t(200,null,4)).fogos,undefined);}
 // A regra que fixa a implantação manda: a escolha de implantação não entra
 r=S.lpSimCompute({abcMax:1000,implRegra:200,pisosMax:3,fogosMax:4,area:1000},{t:'T3',pisos:2,caves:2,impl:.4},tab.setubal);assert.equal(r.abc,400);assert.equal(r.implArea,200);assert.ok(r.p.fogos<=4);
 const rows=S.lpSimRows(r,{t:'T3',pisos:2,caves:2,impl:.4},{abcMax:1000,implRegra:200,pisosMax:3});assert.match(rows[0][1],/400 m² \(abaixo do teto de 1[\s\u00a0.]?000 m²\)/);
 assert.match(S.lpSimAssumed(r,{t:'T3',pisos:2,caves:2,impl:.4},{implRegra:200,pisosMax:3}),/^Assumido: T3 de 115 m².*Fogos em simulação, não autorizados\.$/);
 // Sem teto na regra: implantação escolhida × pisos; a cedência em espécie muda a área de cálculo
 {const b={abcMax:Infinity,semTeto:true,implRegra:null,area:5000,cedencia:{deducao:2000,ref:'n.º 18'}};
  assert.equal(Math.round(S.lpSimCompute(b,{t:'T2',pisos:2,caves:1,impl:.7,ced:'b'},tab.seixal).abc),4200);assert.equal(Math.round(S.lpSimCompute(b,{t:'T2',pisos:2,caves:1,impl:.7,ced:'nao'},tab.seixal).abc),7000);
  const q=S.lpSimCompute(b,{t:'T2',pisos:2,caves:1,impl:.7,ced:'b'},tab.seixal);assert.match(S.lpSimRows(q,{t:'T2',pisos:2,caves:1,impl:.7},b)[0][1],/70% de 3[\s\u00a0.]?000 m² × 2 pisos/);assert.match(S.lpSimAssumed(q,{t:'T2',pisos:2,caves:1,impl:.7},b),/depois de ceder 2[\s\u00a0.]?000 m²/);}
 for(const m of Object.keys(tab)){const x=S.lpSimCompute(base,{t:'T2',pisos:4,caves:1,impl:.3},tab[m]);assert.ok(x&&Number.isInteger(x.p.fogos),'simulação sem resultado em '+m);}}
// Relevo pela grelha de declive do LiDAR (bloco LP_DECLIVE): endereço da célula, estatística e integridade dos ficheiros
{const dec=html.slice(html.indexOf('// LP_DECLIVE_START'),html.indexOf('// LP_DECLIVE_END'));assert.ok(dec.length>1000,'bloco LP_DECLIVE em falta');
 const c3=vm.createContext({});vm.runInContext(dec+';this.D={lpSlopeAddr,lpSlopeStats,lpSlopePoints,lpSlopeText};',c3);const D=c3.D;
 assert.deepEqual({...D.lpSlopeAddr(-119975,-98025)},{file:'-12_-10',tile:'-120000_-98000',i:0});
 assert.deepEqual({...D.lpSlopeAddr(-119025,-98975)},{file:'-12_-10',tile:'-120000_-98000',i:(19*20+19)*4});
 assert.equal(D.lpSlopeAddr(-88480,-101510).tile,'-89000_-101000');
 assert.equal(D.lpSlopeStats([null,[0,0,0,0]]),null);
 const st=D.lpSlopeStats([[4,10,2,30],[8,20,6,34],null]);assert.equal(st.slope,6);assert.equal(st.drop,8);assert.equal(st.cota,64);assert.equal(st.cells,2);assert.equal(st.asked,3);assert.equal(st.steep,false);assert.equal(st.uneven,true);assert.equal(D.lpSlopeStats([[25,28,2,10]]).steep,true);assert.equal(D.lpSlopeStats([[5,35,2,10]]).steep,true);assert.equal(D.lpSlopeText(D.lpSlopeStats([[3,9,3,255]])),'Declive mediano de 3% · desnível de cerca de 1,5 m · cota de 510 m ou mais');
 assert.equal(D.lpSlopeStats([[3,9,2,10]]).steep,false);assert.equal(D.lpSlopeText(D.lpSlopeStats([[3,9,3,10]])),'Declive mediano de 3% · desnível de cerca de 1,5 m · cota de 20 m');
 assert.equal(D.lpSlopePoints([[0,0],[200,0],[200,100],[0,100],[0,0]],[100,50]).length,8);assert.equal(D.lpSlopePoints([[0,0],[10,0],[10,10],[0,0]]).length,0);
 const dir=new URL('../data/cartografia/lidar-declive/',import.meta.url),idx=JSON.parse(fs.readFileSync(new URL('indice.json',dir),'utf8'));let n=0;
 for(const k of idx.ficheiros){const tiles=JSON.parse(fs.readFileSync(new URL(k+'.json',dir),'utf8')).tiles;for(const [id,g] of Object.entries(tiles)){assert.equal(Buffer.from(g,'base64').length,1600,id);const [e,nn]=id.split('_').map(Number);assert.equal(D.lpSlopeAddr(e+25,nn-25).file,k);n++;}}
 assert.equal(n,idx.folhas);assert.ok(n>5000);
 // Locais conhecidos: a Pena fica a cerca de 480 m e é íngreme; o Terreiro do Paço é plano e baixo
 const cell=(x,y)=>{const a=D.lpSlopeAddr(x,y),u=Buffer.from(JSON.parse(fs.readFileSync(new URL(a.file+'.json',dir),'utf8')).tiles[a.tile],'base64');return [...u.subarray(a.i,a.i+4)];};
 const pena=cell(-109254,-97019),paco=cell(-87269,-106179);assert.ok(pena[3]*2>400&&pena[0]>15,'Pena '+pena);assert.ok(paco[3]*2<12&&paco[0]<6,'Terreiro do Paço '+paco);}
// Pisos pela envolvente (LiDAR, assumido) e teto pelo índice do n.º 9 de Setúbal (auditoria de 18/12/2026). Desde 19/12/2026 a impermeabilização não é implantação:
// sem implantação na regra (Setúbal, faixa marginal) não há teto e só o ramo do interior da parcela tem número (números falsos setubal-p2/p6 da prova cega).
{const s={impermeabilizacao:.7,implantacaoLivre:'x',pisosPelaEnvolvente:true,alturaMax:28,condicaoBase:'faixa_marginal',indiceAlternativo:['índice do n.º 9',1.5],base:'lote',basis:'x',usos:['habitacao']};
 {const f=M.teto(s,1199,'Habitação',{env:{h:16.5,pisos:4,cells:18}});assert.equal(f.total,null,'a impermeabilização não dá área');assert.equal(f.implantacaoLivre,true);assert.equal(f.condicional.total,1798.5);assert.match(f.condicional.se,/interior da parcela/);assert.ok(!f.rows.some(r=>/Implantação até|implantação × pisos/i.test(r[0])));assert.match(f.limit,/não fixa/);
  const g=M.teto(s,1199,'Habitação',{});assert.equal(g.total,null);assert.equal(g.condicional.total,1798.5,'sem envolvente fica o ramo condicional');assert.match(g.limit,/faixa marginal/);
  assert.equal(M.teto({...s,indiceAlternativo:null},1199,'Habitação',{}),null,'sem ramo com número não há resposta');}
 const c={...s,implantacaoLivre:null,ocupacao:.7};
 const t=M.teto(c,1199,'Habitação',{env:{h:16.5,pisos:4,cells:18}});assert.equal(Math.round(t.total),3357);assert.equal(t.fogos,null);assert.equal(t.assumido,true);assert.match(t.condicao,/faixa marginal/);assert.match(row(t,'Pergunta'),/Não: 1799 m²/);
 const cap=M.teto({...c,condicaoBase:null,indiceAlternativo:null,indiceMax:['índice do n.º 9',1.5,'interior']},1199,'Habitação',{env:{h:16.5,pisos:4,cells:18}});assert.equal(cap.total,1798.5);assert.match(cap.limit,/índice do n\.º 9/);
 {const n=M.teto(c,1199,'Habitação',{});assert.equal(n.total,null,'sem envolvente não há teto');assert.equal(n.condicional.total,1798.5);assert.match(row(n,'Pisos pela envolvente'),/não lida/);assert.equal(row(n,'Se a construção for para o interior'),'1799 m² (índice do n.º 9 1,5 × área)');}
 const low=M.teto({...c,alturaMax:12.5,indiceMax:null},1000,'Habitação',{env:{h:30,pisos:8,cells:5}});assert.equal(low.total,2800,'12,5 m dá no máximo 4 pisos');
 assert.equal(M.teto({...c,pisosPelaEnvolvente:false},1199,'Habitação',{env:{h:16.5,pisos:4,cells:18}}).total,null);
 // Intervalo da envolvente: dominante no cálculo; cenário alto só quando a regra admite ir até ao mais alto; teto de altura respeitado.
 const hi=M.teto({...c,pisosAteMaisAlto:true},1000,'Habitação',{env:{h:7.6,pisos:2,hMax:19,pisosMax:5,cells:20}});
 assert.equal(hi.total,1400);assert.deepEqual({...hi.envolvente},{dominante:2,alto:5,usa:5});assert.equal(hi.alto.total,3500);assert.match(row(hi,'Pisos pela envolvente'),/2 a 5 pisos/);
 const media=M.teto({...c,alturaMax:12.5,alturaMedia:true},1000,'Habitação',{env:{h:7.6,pisos:2,hMax:19,pisosMax:5,cells:20}});
 assert.equal(media.alto,null);assert.equal(media.envolvente.usa,2);assert.equal(media.envolvente.alto,4,'12,5 m: no máximo 4 pisos');assert.match(row(media,'Pisos pela envolvente'),/média da envolvente/);assert.match(row(media,'Pisos pela envolvente'),/observado na envolvente: 2 a 5 pisos/);
 const lim=M.teto({...c,pisosAteMaisAlto:true,indiceMax:['índice',2.5]},1000,'Habitação',{env:{h:7.6,pisos:2,hMax:19,pisosMax:5,cells:20}});assert.equal(lim.alto.total,2500,'o índice máximo limita o cenário alto');
 // Regra com pisos fixados: a envolvente não entra
 // Implantação livre (Seixal ER urbanizado): há pisos e não há área; pergunta da cedência com os dois ramos perto do limiar
 const livre={pisosPelaEnvolvente:true,alturaMedia:true,alturaMax:13,implantacaoLivre:true,cedenciaEspecie:{limiar:5000,deducao:2000,ref:'n.º 18',q:'Cede?',nao:'art. 77.º',simB:'2000 no terreno',simA:'noutro ponto'},base:'lote',basis:'x',usos:['habitacao']};
 const lv=M.teto(livre,4989,'Habitação',{env:{h:8,pisos:2,hMax:12.5,pisosMax:3,cells:9}});assert.equal(lv.total,null);assert.equal(lv.implantacaoLivre,true);assert.equal(lv.cedencia.deducao,2000);assert.match(row(lv,'Pergunta'),/^Não \(por defeito\): art\. 77\.º; a área de cálculo continua 4989 m² · Sim, 2000 no terreno: ficam 2989 m² · Sim, noutro ponto: conta a área toda.*certidão/);assert.match(lv.limit,/não fixa/);
 assert.equal(M.teto(livre,4000,'Habitação',{env:{h:8,pisos:2,cells:9}}).cedencia,null);assert.equal(M.teto(livre,4989,'Habitação',{}),null,'sem envolvente não há resposta');
 const fix=M.teto({ocupacao:.5,pisos:3,pisosPelaEnvolvente:true,usos:['habitacao'],basis:'x'},1000,'Habitação',{env:{h:20,pisos:5,pisosMax:7,cells:9}});assert.equal(fix.total,1500);assert.equal(fix.envolvente,null);}
// Condição da regra: o número aparece como «se…»
{const t=M.teto({ocupacao:.4,implMax:250,pisos:2,condicaoBase:'lote_constituido',base:'lote',basis:'x',usos:['habitacao']},1200,'Habitação');assert.match(t.condicao,/^Se o terreno for um lote/);assert.equal(t.total,500);}
console.log('Motor único: testes passaram');
// Envolvente onde o PDM a manda seguir (18/12/2026): VFX art. 52.º (cércea média da frente; impermeabilização 70 % como teto da implantação) e Mafra art. 46.º (cércea dominante até ao máximo do nível do núcleo)
{const rules=JSON.parse(fs.readFileSync(new URL('../data/aml-pdm-parameter-rules.json',import.meta.url),'utf8')).rules,get=(m,id)=>rules.find(r=>r.municipio===m&&r.id===id);
 const env={pisos:4,pisosMax:6,h:12,hMax:18,cells:12};
 const v=M.teto(get('vila franca de xira','urbanizado').cenario,1000,'Habitação',{env});assert.equal(v.total,null);assert.equal(v.implantacaoLivre,true,'implantação pela ocupação tradicional, simulada');assert.equal(v.envolvente.dominante,4);
 assert.equal(M.teto(get('vila franca de xira','urbanizado').cenario,1000,'Habitação'),null,'sem LiDAR não há número');
 const n=get('mafra','consolidado').cenarioPorNivel;let x=M.teto(n.III,800,'Habitação',{env});assert.equal(x.implantacaoLivre,true);assert.equal(x.envolvente.dominante,2,'nível III: até 6,5 m, 2 pisos');
 x=M.teto(n.I,800,'Habitação',{env});assert.equal(x.envolvente.dominante,4);assert.equal(x.total,null);}
console.log('Envolvente VFX e Mafra: testes passaram');
// Taxa de infraestruturas: número só onde a tabela tem €/m² de habitação; nos outros concelhos, pedir à Câmara
{const sim=html.slice(html.indexOf('// LP_SIM_START'),html.indexOf('// LP_SIM_END')),c=vm.createContext({});vm.runInContext(block+';'+sim+';this.T=lpSimTax;',c);
 const tx=JSON.parse(fs.readFileSync(new URL('../data/aml-taxas.json',import.meta.url),'utf8')).concelhos;assert.equal(Object.keys(tx).length,18);
 assert.match(c.T({abc:600},{tax:tx.seixal}).text,/^Taxa de infraestruturas \(estimativa\): 22[\s\u00a0.]?600 € \(37,66 €\/m² × 600 m², tabela de 2026\)/);
 assert.match(c.T({abc:600},{tax:tx.almada}).value,/a/);assert.match(c.T({abc:600},{tax:tx.sintra}).text,/peça a estimativa à Câmara/);assert.equal(c.T({abc:600},{tax:null}),null);}
console.log('Taxas: testes passaram');
// Rampa (só aviso em terreno curto ou estreito; nunca desconta) e cedências de Setúbal (art. 157.º, n.º 2)
{const sim=html.slice(html.indexOf('// LP_SIM_START'),html.indexOf('// LP_SIM_END')),c=vm.createContext({});vm.runInContext(block+';'+sim+';this.S={lpSimDims,lpSimRampNote,lpSimCedencia};',c);const S=c.S;
 const rect=(w,h)=>{const k=111320*Math.cos(38.5*Math.PI/180),x=w/k,y=h/110540;return {geometry:{type:'Polygon',coordinates:[[[-9,38.5],[-9+x,38.5],[-9+x,38.5+y],[-9,38.5+y],[-9,38.5]]]}};};
 let d=S.lpSimDims(rect(40,30));assert.ok(Math.abs(d.long-40)<.5&&Math.abs(d.short-30)<.5);assert.equal(S.lpSimRampNote(d,2),'');assert.equal(S.lpSimRampNote(S.lpSimDims(rect(18,12)),0),'');
 assert.match(S.lpSimRampNote(S.lpSimDims(rect(18,12)),1),/curto/);assert.match(S.lpSimRampNote(S.lpSimDims(rect(60,5)),2),/estreito/);
 assert.equal(S.lpSimCedencia({abc:1000},{cedPdm:{m2:50,area:'área consolidada',ref:'art. 157.º'}}).match(/cerca de ([\d\s.]+) m²/)[1].trim(),'500');assert.equal(S.lpSimCedencia({abc:1000},{}),'');}
console.log('Rampa e cedências: testes passaram');
{const sim=html.slice(html.indexOf('// LP_SIM_START'),html.indexOf('// LP_SIM_END'));assert.match(sim,/consolidad\|a consolidar/,'cedências também nas áreas a consolidar');}
// Lisboa, traçado urbano D (art. 42.º, n.º 7): índice por escalão com mínimo de 150 m² e altura dominante só como informação; Cascais: pisos modais só no ramo «sim» da dominância (art. 63.º, n.º 4, c))
{const s=html.slice(html.indexOf('["lisboa",/espaco central e habitacional tracado urbano d consolidado$/,')).split('],\n')[0]+']',L=vm.runInContext('('+s.slice(s.indexOf('{'),s.lastIndexOf('}')+1)+')',vm.createContext({}));
 const env={pisos:1,pisosMax:2,h:4,hMax:7,cells:10};
 assert.equal(M.teto(L,130,'Habitação',{env}),null,'130 m² ou menos: depende da profundidade');
 let x=M.teto(L,140,'Habitação',{env});assert.equal(x.total,140,'1,0 abaixo de 150 m²');
 x=M.teto(L,180,'Habitação',{env});assert.equal(x.total,150,'mínimo de 150 m²');assert.match(x.rows.find(r=>r[0].startsWith('Construção pelo índice'))[0],/mínimo de 150 m² sempre permitido/);
 x=M.teto(L,400,'Habitação',{env});assert.equal(x.total,280);assert.equal(x.envolventeInfo.pisos,1,'a envolvente não sobe a dois');assert.match(row(x,'Altura pela envolvente'),/^1 piso \(os dominantes\); se a moradia existente tiver um piso, pode passar a dois/);
 assert.equal(M.teto(L,400,'Habitação').envolventeInfo,null,'sem LiDAR não há informação');assert.equal(M.teto(L,400,'Habitação').total,280);
 const C={indice:['Índice de edificabilidade',.5],ocupacao:.3,condicaoBase:'sem_dominancia_morfotipologica',envolventeInfo:{ramoSim:true,texto:'art. 63.º'},base:'lote',basis:'x',usos:['habitacao']};
 x=M.teto(C,1000,'Habitação',{env:{pisos:3,pisosMax:4,h:10,hMax:14,cells:12}});assert.equal(x.total,500);assert.match(row(x,'Pergunta'),/^Sim: valem a altura e a volumetria dominantes da envolvente \(cerca de 3 pisos no LiDAR de 2024, assumido; art\. 63\.º/);assert.equal(row(x,'Altura pela envolvente'),undefined);
 assert.doesNotMatch(row(M.teto(C,1000,'Habitação'),'Pergunta'),/LiDAR/);}
console.log('Envolvente Lisboa D e Cascais: testes passaram');
