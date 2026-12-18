# Esquema · regras das UOPG e unidades de execução (por município)

Objetivo: para cada UOPG / SUOPG / UOP / UNOP / unidade de execução (UE) com termos de referência no PDM, registar **só as regras que mudam a resposta da ficha**: o que se pode construir, quanto, que cedências, se é preciso plano/UE antes, que limiares de área, que encargos, que estudos. Instrumento de pré-viabilidade, não substitui a leitura do regulamento.

Ficheiro de saída: `/mnt/project-files/uopg-regras/<municipio>.json`

```json
{
  "municipio": "seixal",
  "fonte": {"diploma": "Aviso 2388/2015 (consolidado jun. 2025)", "url": "https://...", "onde": "Anexo I"},
  "regras_comuns": [ {"regra": "texto curto", "ref": "art. 82.º, n.º 5", "citacao": "excerto literal ≤ 250 caracteres"} ],
  "unidades": [
    {
      "id": "UOPG 62",                       // como no regulamento; SUOPG/UE como "UE 62.1"
      "nome": "Laranjeiras/Redondos/Foros da Catrapona",
      "tipo": "UOPG|SUOPG|UOP|UNOP|UE",
      "pai": null,                            // id da UOPG mãe, para SUOPG/UE
      "ref": "Anexo I, UOPG 62 (pp. AI 44-48)",
      "execucao": {
        "instrumento": ["UE","loteamento","reparcelamento","PP","PU","contrato","livre"],
        "obrigatorio_antes_de_edificar": true,          // true / false / null (não diz)
        "operacoes_tratadas_como_loteamento": true,       // true se o texto disser que todas as operações têm impacto de loteamento
        "sistema": "compensação|cooperação|imposição|null",
        "ref": "n.os 3, 13; Execução n.os 1-2"
      },
      "limiares_area": [ {"valor_m2": 5000, "efeito": "parcela ≥ 5000 m² fora de reconversão → UE + discussão pública", "ref": "n.º 13"} ],
      "parametros": {
        "indice": [{"valor": 0.70, "tipo": "edificabilidade|utilização|ocupação|implantação|volumétrico|impermeabilização", "base": "área da parcela|UE|UOPG|n/d", "condicao": "só em reconversão inviável", "ref": "n.º 23 a)"}],
        "altura_m": [{"valor": 13, "condicao": "", "ref": ""}],
        "pisos": [{"valor": 2, "condicao": "", "ref": ""}],
        "fogos_max": [{"valor": null, "condicao": "", "ref": ""}],
        "densidade": [],
        "area_construcao_max_m2": [],
        "afastamentos": [{"valor": "laterais ≥ 3 m; tardoz ≥ 5 m", "condicao": "moradias em ER 2", "ref": "n.º 11"}],
        "lote_minimo_m2": [],
        "outros": []
      },
      "usos": {"dominante": "", "admitidos": [], "interditos": [], "habitacao_custos_controlados": "", "ref": ""},
      "cedencias": [ {"tipo": "parcela edificável para o município|espaços verdes|equipamentos|vias|percentagem total|escalões", "valor": "2000 m²", "condicao": "", "ref": "n.º 18 b)"} ],
      "alternativas_cedencia": [ {"texto": "parcela ≥ 5000 m² noutro ponto da UOPG", "ref": "n.º 18 a)"} ],
      "encargos": [ {"a_quem": "Associação de Moradores …", "o_que": "despesas de infraestruturas", "condicao": "condição para fruir as infraestruturas", "ref": "n.os 4-6"} ],
      "estudos_obrigatorios": [ {"o_que": "estudo de ruído / descontaminação / hidráulico …", "ref": ""} ],
      "planos_ou_titulos": [ {"o_que": "PP revogado X (perfis mantêm-se) / alvará n.º …", "ref": ""} ],
      "reuniao_camara": {"nivel": "sim|recomendada|nao", "motivo": "frase curta", "criterio": "ue_por_delimitar|plano_obrigatorio|cedencia_em_especie|limiar_area|uopg|…"},
      "documentos_a_pedir": [ ["documento", "entidade"] ],
      "citacoes": [ {"ref": "n.º 13", "texto": "excerto literal ≤ 250 caracteres que sustenta a regra mais importante"} ],
      "confianca": "alta|media|baixa",
      "notas": "dúvidas, remissões não resolvidas, ou 'sem regras próprias: aplica-se a categoria de solo'"
    }
  ],
  "lacunas": ["o que não foi possível ler e porquê"]
}
```

## Regras de preenchimento
- **Só o que está escrito.** Cada valor tem `ref`. Nada de práticas municipais, estimativas ou leituras «habituais». Se o texto remete para outro artigo, siga a remissão quando estiver no mesmo regulamento; senão registe em `notas`.
- **Não inventar zeros.** Campo sem informação = lista vazia ou `null`. «Sem regras próprias» vai em `notas` e `confianca` continua a refletir a leitura.
- Unidades com só objetivos genéricos (sem números nem obrigações) entram na mesma, com listas vazias e nota «sem regras próprias».
- Critérios de `reuniao_camara.nivel` (proposta, alinhada com `/mnt/project-files/reuniao-camara/aml-reuniao-camara-rules.json`):
  - **sim** quando o texto exige PP, PU, UE ou contrato antes de edificar/lotear (`plano_obrigatorio` / `ue_por_delimitar`), ou há medidas preventivas/suspensão.
  - **recomendada** quando há regras próprias mas a aplicação depende da câmara: cedência em espécie à escolha, índices excecionais «em casos justificados», limiares de área, parâmetros «a definir em PP/UE» sem obrigação expressa, UOP indicativas.
  - **nao** quando os parâmetros são fixos e aplicáveis diretamente.
- Citações literais curtas (≤ 250 caracteres), em português, sem as reescrever.
- Português europeu. JSON válido (`python3 -c "import json;json.load(open(f))"`).
