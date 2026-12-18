"""Converte as respostas NDJSON do pdms.pt em «capturas» no formato do motor (para o comparar.py).
Uso: python3 -I pdms_para_capturas.py <pasta-pdms> <pasta-saida>   -> <saida>/capturas/<id>.json
analise: linhas «Solo Urbano›Subclasse» (a zona do pdms); ficha: condicionantes presentes, instrumentos especiais, artigos, falhas."""
import json,sys,os,glob
src,dst=sys.argv[1:3];os.makedirs(dst+'/capturas',exist_ok=True)
for f in sorted(glob.glob(src+'/*.json')):
    id=os.path.basename(f)[:-5];res=None;txt=open(f).read().strip()
    for ln in txt.splitlines():
        try: d=json.loads(ln)
        except Exception: continue
        if d.get('event')=='result': res=d['data']
    if not res:
        json.dump({'id':id,'origem':'lote','erro':'pdms sem resultado: '+txt[:100]},open(f'{dst}/capturas/{id}.json','w'));continue
    z=res.get('zoning') or []
    analise='\n'.join(f"{x.get('class','')} › {x.get('subclass','')}" for x in z)
    L=[]
    for c in res.get('constraints') or []:
        if c.get('present'): L.append(f"{c.get('label','')} — {c.get('detail','')}")
        elif c.get('unavailable') or c.get('unknown'): L.append(f"FALHA fonte indisponível: {c.get('label','')}")
    for s in res.get('special_instruments') or []: L.append(f"Instrumento: {s.get('name','')}")
    reg=res.get('regulation') or {}
    arts=reg.get('articles')
    if arts: L.append('Regulamento '+str(reg.get('reference',''))+' '+' '.join('art. '+str(a.get('number',a) if isinstance(a,dict) else a) for a in arts))
    json.dump({'id':id,'origem':'lote','analise':analise,'analise_completa':analise,'ficha':'\n'.join(L),'pdms_confianca':res.get('confidence')},open(f'{dst}/capturas/{id}.json','w'),ensure_ascii=False)
print(len(os.listdir(dst+'/capturas')))
