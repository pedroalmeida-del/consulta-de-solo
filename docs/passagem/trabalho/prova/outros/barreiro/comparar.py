import json,re,sys
R=json.load(open('fichas-reextraidas.json'))
D=json.load(open('/mnt/project-files/regras/municipios/barreiro.json'))['uopg']
def lim(q,k):
    v=q.get(k) or []
    return v[2] if len(v)>=3 else (v[-1] if v else None)
def tonum(s):
    if s is None: return None
    s=s.replace('.','').replace(',','.')
    try: return float(s)
    except: return s
res=[]
for r,d in zip(R,D):
    diffs=[]
    if r.get('nome') and r['nome'].rstrip('.')!=d['nome'].rstrip('.'): diffs.append(('nome',d['nome'],r.get('nome')))
    if r.get('categoria') and r['categoria']!=d['categoria']: diffs.append(('categoria',d['categoria'],r['categoria']))
    if r['area_ha']!=d['area_total_ha']: diffs.append(('area',d['area_total_ha'],r['area_ha']))
    lf=tonum(lim(r['quadro'],'fogos')); 
    if lf!=(float(d['fogos_limite_unidade']) if d['fogos_limite_unidade'] is not None else None): diffs.append(('fogos_lim',d['fogos_limite_unidade'],lf))
    lh=lim(r['quadro'],'fha'); dh=d['fogos_ha_limite_quadro']
    if (lh if lh not in ('–','-') else None)!=(dh or None): diffs.append(('fha_lim',dh,lh))
    dp=d.get('parametros') or {}
    m={'ib':'ib','p_pct':'p_pct','Db':'Db_fogos_ha','Dlq':'Dlq_fogos_ha','F':'fogos_max','Sb':'Sb_ha','Slq':'Slq_ha','Ceq':'Ceq_m2_fogo','Ccom':'Ccom_m2_fogo','CESTH':'CESTH_lugares_fogo'}
    for k,dk in m.items():
        rv=r['param'].get(k,[None])[0]; dv=dp.get(dk)
        if rv!=dv: diffs.append(('param.'+k,dv,r['param'].get(k)))
    res.append({'n':r['n'],'id':d['id'],'nome':d['nome'],'categoria':d['categoria'],'conjuntos':r['conjuntos'],'nmax_texto':r['param'].get('nmax'),'diffs':diffs})
json.dump(res,open('comparacao.json','w'),ensure_ascii=False,indent=1)
ok=[x for x in res if not x['diffs'] and x['conjuntos']<=1]
print('sem diferenças e conjunto único:',len(ok),'| com diferenças:',sum(1 for x in res if x['diffs']),'| vários conjuntos:',sum(1 for x in res if x['conjuntos']>1))
import collections;print(collections.Counter(d[0] for x in res for d in x['diffs']))
for x in res:
    if x['diffs']: print(x['id'],x['nome'][:25],x['conjuntos'],x['diffs'][:4])
