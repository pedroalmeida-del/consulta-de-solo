"""Aplica as correções da auditoria (Opus, 17/12/2026) aos JSON de uopg-regras. Idempotente."""
import json,glob,re
D='/mnt/project-files/uopg-regras/'
def load(m): return json.load(open(D+m+'.json'))
def save(m,d): json.dump(d,open(D+m+'.json','w'),ensure_ascii=False,indent=1)
# Seixal: correções pontuais
s=load('seixal')
for u in s['unidades']:
    if u['id']=='UOPG 62':
        for a in u['parametros']['afastamentos']:
            if a['ref']=='n.º 11': a['valor']='mínimos de 3 m e tardoz de 5 m (o texto não diz «laterais»)'
        if 'art. 44.º' not in u['execucao']['ref']: u['execucao']['ref']='art. 44.º, n.º 2 (ER urbanizado); Anexo I n.os 3, 13, 22; Execução n.os 1-2'
        u.setdefault('alternativas_cedencia',[])
        if not any('n.º 17' in x.get('ref','') for x in u['alternativas_cedencia']):
            u['alternativas_cedencia'].append({'texto':'Sem pedido de compensação na discussão pública, o titular cumpre os parâmetros gerais de espaços de utilização coletiva (art. 77.º); os 2000 m² do n.º 18 só valem havendo compensação em espécie','ref':'n.os 17-18'})
    if u['id']=='UE 13.3' and 'Baixa Densidade' in u['usos']['dominante']:
        u['usos']['dominante']='reconversão urbanística (ER 2)'; u['notas']=(u.get('notas') or '')+' [auditoria: «Baixa Densidade» pertence à UE 13.1]'
save('seixal',s)
# Nível único: «sim» exige obrigatorio_antes_de_edificar == true (regra da auditoria)
resumo={}
for f in sorted(glob.glob(D+'*.json')):
    m=f.split('/')[-1][:-5]
    if m=='prova-uopg': continue
    d=json.load(open(f)); n=0
    for u in d['unidades']:
        r=u.get('reuniao_camara') or {}
        if r.get('nivel')=='sim' and (u.get('execucao') or {}).get('obrigatorio_antes_de_edificar') is not True:
            r.setdefault('nivel_original','sim'); r['nivel']='recomendada'
            r['motivo']=(r.get('motivo') or '')+' (instrumento previsto, sem obrigação expressa de o aprovar antes: «recomendada» pela regra única de 17/12/2026)'
            n+=1
    d['regra_nivel']='sim só com citação de precedência (precedida de, obrigatoriamente, dependem da prévia, proibidas até, só após), medidas preventivas ou limiar que impõe UE, sem regime transitório aplicável à categoria; recomendada se o instrumento está só previsto/designado, há regime transitório ou discricionariedade; nao se parâmetros fixos sem instrumento pendente. Avaliar por parcela.'
    json.dump(d,open(f,'w'),ensure_ascii=False,indent=1); resumo[m]=n
print('sim→recomendada:',resumo)
