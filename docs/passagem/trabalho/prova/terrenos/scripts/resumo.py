import json,sys
d=json.load(open(f'/mnt/project-files/prova/terrenos/bruto/{sys.argv[1]}.json'))
for t in d['lotes']:
  f=t.get('factos')
  if not f: print(t['id'],t['tipo'],'FALTA',t.get('falta'));continue
  c={k:[ (h.get('area_m2'),h.get('dist_m'),{a:b for a,b in h['atributos'].items() if b not in(None,'',' ')}) for h in v][:4] for k,v in f['condicionantes'].items() if v and v!='sem cópia'}
  print('##',t['id'],t['centro'],t['tipo'],f['area_lote_m2'],'|',t.get('nota',''))
  print('  CRUS',[ (x['fid'],x['designacao'],x['classe'],x['data'],x['area_m2']) for x in f['crus']],'viz',f['crus_vizinhas_15m'])
  if f.get('subzonas'): print('  SUB',f['subzonas'])
  if f.get('uopg'): print('  UOPG',f['uopg'])
  print('  PLANOS',f.get('planos_snit'))
  for k,v in c.items(): print('  ',k,json.dumps(v,ensure_ascii=False)[:400])
