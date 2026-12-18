# Parâmetros dos lotes dos alvarás de Palmela (2026-12-17)

Nada foi escrito no repositório. Tudo em `/mnt/project-files/loteamentos/parametros/`.

## O que há
- `palmela-lotes-parametros.json`: 5 074 lotes extraídos de 263 alvarás (OCR local tesseract `por` + regras). Campos: `alvara, processo, lote, id_lote, objectid` (ligação ao polígono da camada «Lotes com alvará», `id_lote` = `n_processo_n_lote`), `area_lote_alvara, area_lote_mapa, area_construcao, implantacao, pisos_acima, cave, fogos, lugares_estac, uso, estado_final, parametros_completos, alterado, alteracao_por_confirmar, cadeia, trecho`.
- `cadeia`: alvará base e cada alteração/aditamento que o altera (com os valores «antes»). Exemplo: alvará 209, lote 70, base 240 m², 720 m² de construção, 3 pisos, 6 fogos; a 2.ª alteração repõe os 240 m² (`passa a ter novamente a área de 240`).
- `palmela-lotes-resumo-por-alvara.json`: por alvará, lotes extraídos vs. polígonos, soma das áreas vs. total do alvará.
- `palmela-alvaras-sem-quadro.json`, `auditoria-amostra.json`, `scripts/` (palmela_ocr.py, parse_lotes.py, validar.py; reprodutível).

## Números (9 085 polígonos de lote no mapa em 260 processos; nenhum tinha parâmetros)
- 4 559 lotes ligados a um polígono (50 %), em 119 alvarás; 3 567 com área de construção e fogos.
- Estado: 3 986 **conferido** (área do alvará = área do polígono ±5 %), 255 conferido só na área (sem construção lida), 319 **OCR duvidoso**, 514 sem polígono (numeração do alvará não bate com a do mapa, ex. Palmela Village alvará 254).
- 127 alvarás (2 454 polígonos) **sem quadro de lotes**: sobretudo anos 60-80, cujos parâmetros estão só na planta de síntese (desenho). Ver `palmela-alvaras-sem-quadro.json`. Pelo art. 160.º n.º 2 c) esses lotes caem nas regras do PDM.
- 808 lotes citados em alterações sem valores lidos (`alteracao_por_confirmar`): mostrar o valor da base com aviso. 213 lotes com alteração lida (`alterado`).

## Auditoria (Opus, 46 lotes ao acaso, comparados com a imagem do original)
Antes das correções: 27 ok, 19 com erro; 4 valores errados (1.530,00 lido 1.53; área 178,95 lida 1.0; 471,50 lida 471; pisos da garagem em vez da habitação) e 25 omitidos (STP/«superfície total de pavimentos», «área de ocupação», cave «abaixo da cota de soleira»). Corrigi: descarte de valores implausíveis (<20 m² de lote, <10 m² de construção), mais sinónimos de construção/implantação/cave. Dois dos quatro valores errados passam a vazio; o 471 vs 471,50 (dactilografado) e os pisos mantêm-se. Ficam ~11 % de lotes com algum campo em falta; **não reauditei após as correções**. Na ficha, um campo nulo = «não lido», nunca zero, e os valores `OCR duvidoso` devem mostrar «confirmar no alvará».
Limite: na amostra, 11 de 30 «conferido» tinham campo em falta (não valor errado), logo «conferido» garante a área do lote, não a completude.

## 2.ª auditoria (Opus, 40 lotes novos, após as correções)
15 lotes totalmente certos, 17 só com omissões, 8 com valor errado (12 valores). **Todos os 12 erros eram alterações/aditamentos não aplicados** (ex.: fogos 2→1, área do lote 161,5→242,25); nos 25 lotes lidos só do alvará base **nenhum dígito errado**, só omissões (sobretudo área de construção quando o texto diz «STP»/«superfície total de pavimentos»). Correção feita: novo campo `vigencia` em cada lote — «sem alterações publicadas no geoportal» (299 lotes ligados), «alteração lida e aplicada» (202) ou «valores do alvará base; o alvará tem N alteração(ões) por aplicar: confirmar versão em vigor» (4 067). Os 8 lotes errados da amostra ficam todos neste último grupo. Para a ficha: tratar como fiáveis só os dois primeiros grupos; os restantes mostram o valor do alvará base com aviso, ou só a regra do PDM. Também: «habitação turística» passou a ser reconhecida e STP «não superior a». Alterações lidas subiram de 213 para 322 lotes (formatos «de A para B» e «Área do lote passa para X»), incluindo os alvarás 223 e 209.
Próximo passo para fechar o resto: ler as alterações com um modelo mais forte, só dos ~100 PDFs de alteração dos alvarás 223, 257, 209, 237 e 252 (cobrem a maioria dos lotes alterados).
Alvarás 247 e 223: 247 ficou com 79 conferidos e 6 duvidosos (diferenças reais de área por aditamentos); 223 passou de 171 para 276 conferidos. Alvará 254: continua por resolver (numeração dos lotes diferente da do mapa, 119 «sem polígono»).

## 3.ª ronda: alterações lidas por modelo (Opus)
Quatro subagentes Opus leram o texto OCR das alterações/aditamentos dos alvarás 223 (34 docs), 257 (26), 209 (4), 237 (2) e 252 (2) e extraíram, por documento e data do despacho, os novos valores por lote (`alteracoes-lidas/out_B*.json`; `scripts/aplicar_alteracoes.py` aplica por ordem de data). Aplicadas a 481 lotes (223: 366, 209: 88, 257: 24, 237: 2, 252: 1). Os 7 lotes errados da 2.ª auditoria desses alvarás ficam todos corretos. **Auditoria curta (Opus, 16 lotes lidos nas imagens): 0 valores errados**, 2 omissões no campo `uso` (alt. 209/1 cria escritórios no lote 20 e elimina terciário no lote 52). Logo, tratar `uso` após alteração como indicativo. Lugares «no mínimo» em 223/alt1; caves limitadas a 60 m² (257) e áreas por uso não têm campo próprio e ficam na `nota` da cadeia.
Nos alvarás 223, 257, 209 todas as alterações foram lidas; lotes que nenhuma refere têm `vigencia` «todas as alterações lidas e nenhuma refere este lote». 237 e 252: o quadro anexo não está no texto, por isso ficam «confirmar». Dúvidas marcadas `alteracao_duvidosa` (ex.: 257/alt24 lote 2, 223/alt26 lotes 88 e 90, adt31 fogos) e lotes 287-291 do 223/alt1 (sem texto no PDF oficial).
Efeito no mapa: dos 4 568 lotes ligados, 992 têm vigência firme (sem alterações, ou alterações lidas e aplicadas), 3 576 ainda são «valores do alvará base com alterações por aplicar» (restantes 112 alvarás com alterações: o mesmo método, só ~25 PDFs por alvará em média, pode ser repetido por prioridade).
Alvará 254: linha proposta para o registo de lacunas (numeração dos lotes do alvará ≠ mapa); ver o CSV.

## 4.ª ronda: 12 alvarás maiores (277, 282, 286, 205, 234, 239, 247, 248, 254, 262, 267, 218)
Mesmo método (3 subagentes Opus sobre o texto OCR das alterações, `alteracoes-lidas/out_C*.json`). Cobre ~80 % dos lotes que ainda tinham alterações por aplicar (2 813 de 3 509). Aplicada a ~190 lotes; 30 lotes que uma alteração cita sem valores numéricos (ex.: só polígono de implantação em 247) ficam «confirmar». Auditoria curta (Opus, 16 lotes, imagens): **0 valores errados**, 2 omissões (alterações que mudam só STP de habitação e anexos, sem total: o 282 e 267 têm campos extra `area_construcao_habitacao`/`area_construcao_anexos`), 1 `cave:false` inferido sem texto (lote 49). Total acumulado de auditorias a alterações lidas: 32 lotes, 0 valores errados.
**Resultado final no mapa:** dos 4 568 lotes ligados, **3775 têm vigência firme** (sem alterações, ou todas as alterações lidas), 3 091 com área de construção e fogos já conferidos; os restantes ~790 (alvarás pequenos, 237, 252, 254 e os 30 acima) mostram o valor do alvará base com aviso. O alvará 286 (1 717 lotes) só tem um aditamento sobre hipotecas, sem efeito nos parâmetros.

## Integração sugerida
Juntar por `objectid`/`id_lote` à camada de lotes. Mostrar só `area_construcao`, `fogos`, `pisos_acima`, `cave` quando `estado_final` = conferido e `parametros_completos`; com `alteracao_por_confirmar` acrescentar «alterado por aditamento: confirmar versão em vigor». O estacionamento do lote (`lugares_estac`) é o do alvará, não substitui a regra do PDM.

## Seixal
O serviço (camada 957) tem 536 polígonos por **loteamento**, não por lote, e nenhum documento ligado. Não há lotes a parametrizar sem as plantas/alvarás, que não estão no repositório (lacuna proposta).

## Proposta de linhas para o registo de lacunas
Ver `linhas-registo-lacunas-propostas-parametros.csv`.
