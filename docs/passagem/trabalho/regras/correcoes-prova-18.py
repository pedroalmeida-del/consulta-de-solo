#!/usr/bin/env python3
"""Correções da conferência valor a valor dos 18 terrenos (auditoria independente de 2026-12-17).
Uso: python3 -I correcoes-prova-18.py <caminho de data/aml-pdm-parameter-rules.json>
Depois: node scripts/estado-aml.mjs --write e testes. Falta ainda, em index.html (regras embutidas):
 - Palmela H1: rótulo «Índice de construção (prédio inteiro)» e «vale o maior dos dois» (art. 62.º, n.º 1); retirar o art. 145.º como fonte dos números.
 - Seixal ER: o remate de quarteirão pode exceder a altura do art. 43.º, n.º 2 (art. 41.º, n.º 3).
 - Cascais: rótulo «Altura máxima da fachada» em vez de «Altura de referência» (art. 70.º, n.º 2).
"""
import json, sys
p = sys.argv[1]
d = json.load(open(p, encoding="utf-8"))
rules = d["rules"] if isinstance(d, dict) else d
def rule(m, i):
    r = [x for x in rules if x["municipio"] == m and x["id"] == i]
    assert len(r) == 1, (m, i, len(r)); return r[0]
def metric(r, old, new_label=None, new_value=None):
    hit = [x for x in r["metrics"] if x[0] == old]
    assert len(hit) == 1, (r["id"], old)
    if new_label: hit[0][0] = new_label
    if new_value: hit[0][1] = new_value

r = rule("almada", "consolidado")
metric(r, "Limites por núcleo — regra geral", None,
       "18,5 m Almada/PIA; 15,5 m Laranjeiro/Feijó/Costa; 12,5 m restantes (até 13,4 m com dois pisos comerciais ou rua com inclinação superior a 7 %)")
r["envolvente"]["basis"] = ("Art. 85.º, n.º 2, al. a): só em lotes já destacados; valor modal das fachadas do mesmo lado da rua. "
    "Limites que prevalecem (al. b) e c)): pela largura da rua, 3,5 m a 12,5 m, e acima de 15 m de largura o art. 59.º do RGEU; "
    "por núcleo, 18,5 m Almada/PIA, 15,5 m Laranjeiro, Feijó e Costa, 12,5 m restantes (até 13,4 m com dois pisos comerciais ou inclinação superior a 7 %). "
    "Sem pisos recuados, salvo se um dos edifícios confinantes for mais alto (al. g)).")

r = rule("amadora", "urbano")
metric(r, "Fachada", None,
       "Mantém-se se a cércea está no valor modal do quarteirão; nos restantes casos, o maior entre o edifício demolido e a moda da frente edificada")
r["envolvente"]["basis"] = ("Art. 31.º, n.º 1, al. c): na falta de plano eficaz, consideram-se estabilizadas as alturas dentro do valor modal do quarteirão. "
    "Nos restantes casos, a altura da fachada é o maior de dois valores — a do edifício demolido ou o valor modal das fachadas da frente edificada "
    "do mesmo lado da rua, entre duas transversais, em troço de características tipológicas homogéneas.")

r = rule("sesimbra", "urbano-urbanizavel")
metric(r, "Subespaço H4", None,
       "Índice de construção mínimo 0,70 e máximo 1,00 · 70 fogos/ha · 3 a 5 pisos · habitação até 85% da superfície de pavimentos")
metric(r, "Parcela até 600 m² confinante com via pública", None,
       "Vale o maior de dois valores: os parâmetros aplicados à área em espaço urbano/urbanizável, ou índice e densidade multiplicados por 1,7 nesta parcela, até 30 m de profundidade (art. 115.º, n.º 3)")
metric(r, "Estacionamento em H3 e H4", "Estacionamento mínimo em H3 e H4",
       "1,5 lugares por fogo, dos quais 0,5 públicos (art. 103.º, n.º 4, e art. 104.º, n.º 5)")

r = rule("vila franca de xira", "turismo-programar")
metric(r, "Hotelaria: construção líquida máxima", "Hotelaria, saúde e ação social: construção líquida máxima")
metric(r, "Implantação / impermeabilização líquidas", "Todos os usos: implantação / impermeabilização líquidas")
old = "Base líquida exclui área ocupada por preexistências; distâncias de 10 m hotelaria e 5 m restantes; "
assert r["conditions"].startswith(old)
r["conditions"] = (old + "com linhas de água associadas a zonas inundáveis, a ocupação depende da regularização integral dessas linhas (art. 77.º, n.º 1, al. b)); "
    "o Plano só identifica três Espaços para Turismo: Quinta do Serpa, Quinta e Convento de Santo António e Quinta da Fábrica (art. 76.º, n.º 2); "
    + r["conditions"][len(old):])

# Sintra: pergunta dos pisos vizinhos (valor modal; atualizar a contagem de 10 para 14 em scripts/validate-map.mjs; pedir auditoria antes de publicar)
for i, a in (("habitacional-1", "114.º, n.º 1, al. a)"), ("habitacional-2", "114.º, n.º 1, al. a)"), ("central", "113.º, al. a)"), ("aglomerado-rural", "111.º, al. b)")):
    r = rule("sintra", i)
    assert "envolvente" not in r
    r["envolvente"] = {
        "basis": "Art. " + a + ": cumprir o valor modal, isto é, as características morfotipológicas mais frequentes (art. 6.º, al. hh)), pela ordem: frente edificada do mesmo lado da rua entre duas transversais, quarteirão, frentes envolventes do quarteirão. Sem valor modal determinável, aplica-se o art. 146.º, n.º 2, de preferência por unidade de execução. O valor modal abrange mais do que os pisos (tipologia, alinhamento, volumetria).",
        "label": "Pisos mais frequentes na frente edificada (opcional)",
        "noArea": True,
    }

with open(p, "w", encoding="utf-8") as f:
    json.dump(d, f, ensure_ascii=False, indent=2); f.write("\n")
print("ok")
