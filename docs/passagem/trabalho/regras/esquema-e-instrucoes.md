# Tabela de regras PDM · instruções comuns (um município por agente)

Objetivo do produto (dono: PA): a ficha da app "Consulta de Solo" tem de dizer, de forma simples, o que se pode construir, quantos m², quantos fogos, que condicionantes existem, que documentos pedir e se é precisa reunião na câmara. Esta tarefa constrói a tabela de regras legível por máquina, por município e por classe/categoria de solo, a partir do regulamento do PDM.

## Regras de trabalho
- Repositório em /home/user/consulta-de-solo: SÓ LEITURA. O Codex tem o turno de escrita. Não editar, não fazer commit, não correr `pdm-turn start`.
- Não descarregar nada que o repositório já tenha. O texto oficial do regulamento está em `data/legal-sections/<ficheiro>.json` (`articles[n].lines`). Lê o regulamento INTEIRO (capítulos de solo urbano e rústico, estacionamento, cedências, definições, UOPG, anexos/quadros), não só os artigos já citados.
- Cruzar SEMPRE com o que já existe antes de escrever qualquer regra:
  1. `data/aml-pdm-parameter-rules.json` (regras do teu município: `rules.filter(r=>r.municipio===...)`, `municipalities[...]`, `historicalTables`);
  2. `index.html` (funções `lp<Município>Rule/Box/Match`, `lpRulePalmela`, e todo o código de capacidade/estacionamento que cite o teu município: usa grep pelo nome do município e pelos artigos);
  3. `data/aml-interpretation-review.json`, `data/aml-crus-designation-coverage.json`, `docs/estado-aml.md`, `data/<municipio>-legal-plan-baseline.json` se existir.
  Para cada regra existente: confirma no texto do artigo, e regista se estava certa, errada, incompleta ou sem suporte. Não refazer o que está certo; corrigir e completar.
- Designações CRUS do município (as chaves que a app recebe do mapa): `/tmp/regras-work/designacoes-<slug>.txt` (classe | categoria | designação). Cada designação tem de ficar ligada a uma regra ou listada em `designacoes_crus_sem_regra` com o motivo.
- Nada de adivinhar. Um número só entra com artigo, número e alínea, e uma citação curta literal (até 200 caracteres) do texto. Se o artigo é ambíguo, tem leituras alternativas, remete para planta/anexo/quadro que não está no texto, ou depende de PU/PP/UOPG/alvará, regista em `duvidas` com as leituras possíveis e NÃO escolhas uma em silêncio.
- Atenção a armadilhas conhecidas: índice bruto vs. líquido vs. ao lote; índice aplicável só a loteamento/PP e não a parcela isolada; regra morfológica (média/moda da frente edificada) sem número; área de construção vs. superfície de pavimento vs. ABC; pisos acima/abaixo da cota de soleira; arredondamentos; quadros perdidos na extração de texto (se o quadro não está legível, diz que falta e onde está: página do DR). Regulamentos antigos (anos 90) podem ter sido alterados: usa o texto que o repositório tem e assinala alterações posteriores conhecidas pelo repositório como "por confirmar".
- Podes consultar diariodarepublica.pt / files.diariodarepublica.pt (rede permitida) apenas para confirmar um quadro ou artigo em falta. Não contactar entidades, não gastar dinheiro, não usar serviços pagos.
- Escreve em português europeu.

## Saída
Um único ficheiro JSON válido em `/tmp/regras-work/out/<slug>.json` (UTF-8). Valida com `node -e 'JSON.parse(require("fs").readFileSync(f))'`. Esquema:

```
{
 "municipio": "Nome", "slug": "slug",
 "diploma_base": {"designacao": "", "data": "AAAA-MM-DD", "url": "", "ficheiro_repo": "data/legal-sections/..."},
 "alteracoes_posteriores": [{"designacao": "", "url": "", "efeito": "", "integrada_no_texto_usado": true|false|null}],
 "definicoes": [{"termo": "índice de utilização", "definicao_resumida": "", "base_de_area": "bruta|líquida|lote|parcela|n/d", "artigo": ""}],
 "regras": [{
   "id": "slug-curto",
   "classe_solo": "urbano|rustico",
   "categoria": "", "subcategoria": "",
   "designacoes_crus": ["texto exato das designações CRUS cobertas"],
   "ambito": "parcela|loteamento|plano_pormenor|todos",   // a que tipo de operação se aplicam os números; se diferem, cria regras separadas
   "usos": {"dominante": "", "compativeis": [""], "interditos": [""], "artigo": ""},
   "parametros": {                                           // só os que o regulamento fixa; omitir os restantes
     "indice_utilizacao": {"valor": 0.0, "tipo": "bruto|liquido|lote|parcela|n/d", "texto": "", "artigo": "", "condicao": ""},
     "indice_ocupacao": {...}, "indice_impermeabilizacao": {...}, "indice_volumetrico": {...},
     "altura_maxima_m": {...}, "pisos_acima_solo": {...}, "pisos_abaixo_solo": {...},
     "densidade_fogos_ha": {...}, "fogos_por_lote": {...},
     "parcela_minima_m2": {...}, "frente_minima_m": {...},
     "afastamento_frente_m": {...}, "afastamento_lateral_m": {...}, "afastamento_tardoz_m": {...},
     "profundidade_maxima_m": {...}, "area_construcao_maxima_m2": {...}
   },                                                        // "valor" numérico ou null; intervalos como {"min":..,"max":..}; "texto" guarda a regra literal resumida
   "regra_morfologica": "",                                  // quando a regra é integração/média da frente, sem número
   "cedencias": [{"tipo": "espaços verdes|equipamentos|infraestruturas|habitação", "valor": "", "unidade": "", "artigo": ""}],
   "excecoes": [{"texto": "", "artigo": ""}],
   "depende_de": ["PU|PP|UOPG|unidade de execução|alvará|planta/anexo ...| nada"],
   "calculavel": "sim|condicional|nao", "motivo_calculavel": "", // pode a app calcular m² e fogos só com área da parcela + esta regra?
   "reuniao_camara": "sim|talvez|nao", "motivo_reuniao": "",
   "artigos": ["28.º, n.º 3"], "citacao": "",
   "confianca": "alta|media|baixa",
   "origem_repo": {"existia": true|false, "onde": "aml-pdm-parameter-rules.json#<id> | index.html:<função> | nenhum", "avaliacao": "certa|incompleta|errada|sem_suporte|nova", "diferenca": ""}
 }],
 "estacionamento": [{"uso": "habitação|comércio|serviços|indústria|turismo|equipamento|...", "escalao": "", "lugares": 0, "por": "fogo|100 m² ac|...", "tipo": "privado|público|total", "publico_adicional": "", "pesados": "", "arredondamento": "", "caves": "", "excecoes": "", "artigo": "", "citacao": "", "origem_repo": {...}}],
 "cedencias_gerais": [{"tipo": "", "regra": "", "artigo": "", "citacao": ""}],
 "regras_gerais": [{"tema": "caves|anexos|alinhamentos|contagem de pisos|destaque|legalização|preexistências|...", "regra": "", "artigo": ""}],
 "uopg": [{"id": "", "nome": "", "parametros_resumo": "", "artigo": ""}],
 "cruzamento_repo": {
   "existia": "resumo do que o repositório já tinha para este município e onde",
   "confirmado": 0, "corrigido": [{"onde": "", "antes": "", "depois": "", "porque": ""}], "acrescentado": 0,
   "codigo_nunca_executado_ou_bugs": [{"onde": "index.html:linha", "problema": ""}]
 },
 "duvidas": [{"artigo": "", "questao": "", "leituras_possiveis": ["", ""], "impacto": "", "como_resolver": "documento a pedir / reunião na câmara / consultar planta X"}],
 "designacoes_crus_sem_regra": [{"designacao": "", "motivo": ""}],
 "autocritica": "o que não conseguiste ler ou confirmar, e onde a tabela pode estar errada"
}
```

Resposta final ao orquestrador (curta, texto simples, até 250 palavras): caminho do ficheiro, n.º de regras, n.º de linhas de estacionamento, o que existia / corrigiste / acrescentaste, as 3 a 5 dúvidas mais importantes, e qualquer erro grave encontrado no repositório.

## Versão do regulamento (para evitar retrabalho)
PA quer regras feitas sobre a versão em vigor. Por isso:
- Acrescenta no topo do JSON `"versao": {"estado": "republicacao_confirmada|base_com_alteracoes_integradas|base_com_alteracoes_por_integrar|antigo_por_confirmar", "texto_usado": "", "notas": ""}`.
- Para cada alteração posterior que o repositório já conhece (`municipalities[<m>].later` em aml-pdm-parameter-rules.json, `lpLatest`/`lpLegalLinks` em index.html, `data/aml-plan-catalog.json`, `data/aml-legal-link-audit.json`), tenta ler o ato e diz que artigos muda. As páginas diariodarepublica.pt/dr/detalhe exigem JavaScript: usa WebFetch/WebSearch, ou o PDF em files.diariodarepublica.pt (curl funciona; `pdftotext` está instalado; guarda descargas em /tmp/regras-work/dl/<slug>/ e corre Python com -I). Se alterar parâmetros, integra e marca na regra `"versao_artigo": "<ato>"`. Se não conseguires ler, marca a regra afetada com confiança mais baixa e regista em `duvidas`.
- Cada regra leva `"vigencia": "confirmada|por_confirmar"` conforme o artigo venha de republicação/alteração lida ou de texto antigo não reconfirmado.
- Não percas tempo a procurar alterações desconhecidas além de uma pesquisa rápida; outra conversa trata da recolha documental.
