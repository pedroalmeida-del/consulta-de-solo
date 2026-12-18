"""Revisão manual da capacidade esperada de 8 lotes em duas zonas (Claude Opus 5.5, 17/12/2026)."""
import json
D='/mnt/project-files/prova/terrenos/esperado/'
R={
'almada-06':dict(determinavel='sim',resposta='0 m² de construção privada direta: REN em todo o lote (só usos do anexo II do RJREN, com comunicação à CCDR) e área protegida; a parte turística (648 m²) está «prevista não programada» (arts. 99.º a 102.º) e não edifica sem programação.',
  partes=[{'parte':'turística prevista não programada','area_m2':648,'resposta':'0 sem programação; REN'},{'parte':'espaço cultural e natural (rústico)','area_m2':552,'resposta':'0 (REN; só apoio agrícola fora da REN)'}],
  motivo='Mantido 0, mas explicado por parte: o número vale para as duas zonas, não só para a dominante.'),
'barreiro-06':dict(determinavel='sim',resposta='0 fogos e nenhuma construção privada para habitação. Parte militar (609 m²): uso militar. Parte florestal (591 m², regime florestal): só construção de apoio agrícola/florestal (art. 15.º, prédio < 2000 m²), com parecer do ICNF.',
  partes=[{'parte':'espaço militar (urbano)','area_m2':609,'resposta':'0 (uso militar)'},{'parte':'espaço florestal (rústico)','area_m2':591,'resposta':'0 fogos; só apoio agrícola/florestal'}],
  motivo='Mantido «0 fogos» (o número é para habitação), com a resposta por parte; a afirmação «terreno do Estado» passa a nota (Mata Nacional em regime florestal total pressupõe terreno público, mas a camada não o prova).',reuniao='recomendada (REN por confirmar: a DGT não tem REN vetorial do Barreiro e a ficha UOPG 141 indica REN e RAN)'),
'cascais-06':dict(determinavel='sim',resposta='0 m² para uso privado: parte urbana é verde de proteção a infraestruturas e a parte rústica é espaço de equipamentos e infraestruturas (só infraestruturas/equipamentos públicos).',
  partes=[{'parte':'verde de proteção a infraestruturas','area_m2':616,'resposta':'0'},{'parte':'equipamentos e infraestruturas (rústico)','area_m2':584,'resposta':'0 para uso privado'}],
  motivo='Mantido; «construção interdita em ambas» era exagerado para a parte de equipamentos (admite infraestruturas públicas).'),
'odivelas-07':dict(determinavel='condicional',resposta='Parte verde (992 m², em REN): 0 para uso privado (só apoio até 4 m e 2,5 % de impermeabilização). Parte habitacional EH2 (208 m², excluída da REN): parâmetros dos alvarás 03/02 e 03/04, se não estiver na reserva de solo n.º 4 (268 m² no terreno), que exige unidade de execução (art. 39.º, n.º 4).',
  partes=[{'parte':'espaço verde (REN)','area_m2':992,'resposta':'0'},{'parte':'espaço habitacional nível 2 (exclusão da REN)','area_m2':208,'resposta':'parâmetros do alvará 03/02 ou 03/04'}],
  motivo='Era «sim, 0»: 208 m² (17 %) não é residual, está excluído da REN e pertence a lotes de alvará.',reuniao='sim (reserva de solo: unidade de execução, art. 39.º, n.º 4; duas zonas e alvará)'),
'oeiras-07':dict(determinavel='condicional',resposta='Parte verde (1090 m², toda em REN): 0 para uso privado. Parte habitacional consolidada (108 m²): só pela regra das áreas consolidadas e se integrar uma parcela edificável com a vizinha.',
  partes=[{'parte':'verde urbano (REN)','area_m2':1090,'resposta':'0'},{'parte':'habitacional consolidada','area_m2':108,'resposta':'regra da área consolidada (envolvente)'}],
  motivo='Era «sim, 0»: a parte consolidada não está em REN e tem regime próprio.',reuniao='recomendada (duas zonas; parte habitacional pela envolvente)'),
'seixal-06':dict(determinavel='sim',resposta='0 m² na prática: cheia de 20 anos, REN e domínio hídrico em todo o lote; o índice 0,10 da parte EUE 2 (≈60 m²) não é utilizável.',
  partes=[{'parte':'estuário (rústico)','area_m2':583,'resposta':'0'},{'parte':'uso especial – equipamentos (EUE 2)','area_m2':617,'resposta':'0 (cheia de 20 anos e REN prevalecem)'}],
  motivo='Mantido; acrescentada a resposta por parte.'),
'seixal-07':dict(determinavel='sim',resposta='0 m² para uso privado: espaço verde em 99,5 % do lote (só equipamentos públicos de recreio, impermeabilização ≤ 20 %); as frações residenciais (5 m²) são erro de limite.',
  partes=[{'parte':'espaço verde','area_m2':1194,'resposta':'0 para uso privado'},{'parte':'espaço residencial','area_m2':5,'resposta':'residual (limite cartográfico)'}],
  motivo='Mantido: na prática é uma só zona; a app não deve tratar 5 m² como segunda zona.'),
'sesimbra-06':dict(determinavel='sim',resposta='0 m² para habitação: equipamento (461 m², sem índice, só equipamentos de utilização coletiva) e natural (739 m², sem edificação, área protegida).',
  partes=[{'parte':'equipamento','area_m2':461,'resposta':'0 para habitação; equipamento por decisão da câmara'},{'parte':'natural','area_m2':739,'resposta':'0'}],
  motivo='Mantido; precisado que «0» é para habitação (equipamentos de utilização coletiva continuam possíveis).'),
}
mud=[]
for m in sorted({k.rsplit('-',1)[0] for k in R}):
  f=D+m+'.json'; E=json.load(open(f))
  for l in E['lotes']:
    r=R.get(l['id'])
    if not r: continue
    if 'capacidade_original' not in l: l['capacidade_original']=dict(l['capacidade'])
    c=dict(l['capacidade']); c.update(determinavel=r['determinavel'],resposta=r['resposta'],partes=r['partes'])
    c['revisao']='17/12/2026 Claude Opus 5.5 (após auditoria): '+r['motivo']
    l['capacidade']=c
    if r.get('reuniao'):
      l.setdefault('reuniao_camara_original',l.get('reuniao_camara')); l['reuniao_camara']=r['reuniao']
    mud.append(f"- **{l['id']}**: {l['capacidade_original'].get('determinavel')} → {r['determinavel']}. {r['motivo']}")
  json.dump(E,open(f,'w'),ensure_ascii=False,indent=1)
open('/mnt/project-files/reuniao-camara/REVISAO-8-LOTES.md','w').write('# Capacidade esperada de 8 lotes em duas zonas (17/12/2026)\n\nO original ficou em `capacidade_original`. Regra adotada: o número (m² e fogos de habitação/uso privado) só é «determinável» se valer para **todas** as partes; outros usos admitidos (apoio agrícola, equipamentos, infraestruturas) ficam descritos por parte; cada parte leva a sua resposta em `capacidade.partes`. A app deve mostrar a conclusão por parte e, quando todas dão 0, dizer 0 em vez de «cada zona pode ter regras diferentes».\n\n'+'\n'.join(mud)+'\n')
print('\n'.join(mud))
