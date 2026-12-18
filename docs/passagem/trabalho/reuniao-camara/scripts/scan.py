import json,glob,re,sys,collections
MAP={'alcochete':['141-1997-195831'],'almada':['5-1997-532258','78-2021-168180433'],'amadora':['44-1994-305455'],'loures':['17542-2023-221461589'],'mafra':['5280-2023-208531926'],'odivelas':['19978-2024-887067893'],'oeiras':['19629-2022-202198163'],'sesimbra':['9-2023-206417982','2015-105297982'],'vila-franca-de-xira':['106-2024-898203689'],'sintra':['7-b-2020-129479947'],'moita':['10087-2025-914926343'],'montijo':['15-1997-570305','1076-2015-66372595'],'seixal':['2388-2015-66657805','131-2025-934154126'],'barreiro':['1648-2024-901016934'],'palmela':['19743-2026-1155135513'],'cascais':['20120-2023-223078678'],'setubal':['24171-2026-1175177087'],'lisboa':['703-2020-145585233']}
CAT={
 'discricionario':r'(c[âa]mara municipal pode|pode a c[âa]mara|podem? (ainda )?ser (admitid|autorizad|aceite|viabilizad|permitid)|pode(m)? ser excecionalmente|excecionalmente|excepcionalmente|a t[íi]tulo excecional|a t[íi]tulo excepcional|mediante deliberação|desde que (devidamente )?(justificad|fundamentad)|reconhecid[oa]s? (pela c[âa]mara|de interesse)|interesse (público )?municipal)',
 'envolvente':r'(envolvente|c[ée]rcea dominante|alinhamentos? dominante|moda da c[ée]rcea|frente edificad[ao] (do lado|em que))',
 'plano_exigido':r'(unidades? de execu[çc][ãa]o|plano de pormenor|plano de urbaniza[çc][ãa]o|UOPG|unidades? operativas?|SUOPG|programa[çc][ãa]o|contrato de (urbaniza|planeamento))',
 'parecer':r'(parecer (prévio |pr[ée]vio )?(favor[áa]vel|vinculativo|da|do|das|dos)|consulta (prévia |pr[ée]via )?(à|ao|da|das|dos)|autoriza[çc][ãa]o (prévia )?(da|do|das|dos) (entidade|ICNF|APA|CCDR|DGPC|Patrim)|entidades? competentes?)',
 'estudo':r'(estudo de (enquadramento|conjunto|integra[çc][ãa]o|impacte|tr[áa]fego|mobilidade|volumetria)|estudo urban[íi]stico|projeto de conjunto|plano de conjunto)',
 'transitorio':r'(medidas preventivas|suspens[ãa]o|normas provis[óo]rias|regime transit[óo]rio|compromissos urban[íi]sticos|direitos adquiridos)',
}
out=collections.defaultdict(list)
for m,ids in MAP.items():
  for i in ids:
    base='data/legal-sections/' if glob.glob(f'data/legal-sections/{i}.json') else ''
    for src in [f'data/legal-sections/{i}.json',f'/mnt/project-files/prova/legal-sections/{i}.json']:
      try: d=json.load(open(src))
      except: continue
      for art,v in d['articles'].items():
        L=v['lines']; title=L[1] if len(L)>1 else ''
        for j,line in enumerate(L[2:],2):
          for c,rx in CAT.items():
            if re.search(rx,line,re.I):
              out[m].append({'diploma':i,'art':art,'titulo':title[:60],'cat':c,'txt':line[:300]})
      break
json.dump(out,open('/tmp/reu/hits.json','w'),ensure_ascii=False,indent=0)
for m,h in out.items():
  c=collections.Counter(x['cat'] for x in h); print(m,len(h),dict(c))
