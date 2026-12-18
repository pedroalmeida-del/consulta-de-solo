# Alternativas para as lacunas abertas (2026-12-17)
Autor: Claude Sonnet 5.5, esforço predefinido. Sem escrita no repositório, sem contactos externos, sem custos.
Ficheiros: `registo-lacunas.csv` (18 abertas) e `registo-lacunas-historico.csv` (10) já atualizados, no formato do repositório. Para integrar: copiar para `docs/`, correr `python scripts/registo-lacunas.py` e `--check`, publicar o Excel no mesmo commit. `montijo-perimetros-candidatos.csv` é auxiliar.

## Resolvida (passa ao histórico)
**Medidas preventivas de 2024 (Loures, Sintra, Almada, Setúbal).** Pesquisa no DR com Playwright (a caixa de pesquisa funciona) mais leitura dos 12 resumos quinzenais de atos territoriais de junho a dezembro de 2026 (territorio.substack.com).
- Loures: **Aviso 26073/2026/2**, DR 204, 21/10/2026. Prorroga por um ano a suspensão parcial e as medidas preventivas do PP Quinta do Correio Mor, com parecer favorável da CCDR LVT. Fim previsto cerca de 16/10/2027 (o original produziu efeitos a 16/10/2024).
- Setúbal (Aviso 13524/2024/2, 02/07/2024), Sintra (Aviso 14845/2024/2, 18/07/2024), Almada (Aviso 22754/2024/2, 15/10/2024): 2 anos, prorrogáveis por 1. Nenhuma prorrogação encontrada. Prazos iniciais terminados em 02/07/2026, 18/07/2026 e 15/10/2026.
- Texto sugerido na ficha: «medidas preventivas caducadas por decurso do prazo; sem prorrogação publicada até 17/12/2026». Confiança média (ausência de resultado não prova inexistência). Para Almada, deixar de aplicar a regra restritiva do art. 91.º/320 m² por força destas medidas e usar a do PDM.
- Mudança relevante no estado da fila de vigência: Loures tem agora prazo até 2027.

## Parcial
**Montijo, perímetros → aglomerado → nível (art. 7.º do PDM).** A camada 234 devolve GeoJSON (78 polígonos). Atribuí a cada perímetro a localidade do centroide (OSM Nominatim) e cruzei com a lista do art. 7.º (NI Montijo; NII Lançada, Sarilhos Grandes, Broega, Pegões-Cruzamento; NIII Atalaia, Canha; NIV Jardia, Alto Estanqueiro, Brejo do Lobo, Pegões Velhos, Pegões-Gare, Taipadas; NV restantes). Resultado: NI 3, NII 9, NIII 23, NIV 12, NV 25, ambíguos 6 (Pegões). **É candidato, não chave oficial**: usar com aviso «nível provável» e nunca para fixar parâmetros críticos. A lacuna fica aberta, dificuldade 90→70. Ressalva: não confirma as subzonas de Canha (UM/UH).

## Reverificadas e mantidas (nada novo disponível publicamente)
- **REN de Alcochete, Amadora, Barreiro, Montijo, Sesimbra**: a API OGC da DGT (`srup_ren_areal`, bbox AML) só tem REN de 12 concelhos (Almada, Cascais, Lisboa, Mafra, Moita, Odivelas, Oeiras, Palmela, Seixal, Setúbal parcial, Sintra, V. F. de Xira). O DR só mostra RCM 116/97 (Barreiro) e RCM 81/2012 e 141/97 (Alcochete). Nenhum ato REN novo nos resumos até 11/12/2026. Só a CCDR pode confirmar.
- **Amadora UOP**: o visualizador é ArcGIS Server 10.05 com ADF (ids 35 e 38), com o diretório REST e a pasta WFS_WMS vazios. Sem vetor público.
- **Palmela 252 alt2**: o índice municipal não a liga e 7 variantes dão 404; a alt3 (só lote 32) é uma folha digitalizada. Os índices de 175 (alt1–15 mais aditamento), 209 (alt1–4), 247 (alt1–4) e 218 estão ligados; sem OCR no ambiente, as plantas não foram lidas.
- **Sesimbra editais 35–37**: a pasta municipal só tem 35, 36, 37 e 71/2025 (este é de territórios florestais, irrelevante). Sem aviso de 2025 no DR.
- Seixal 30A82, loteamentos (14 concelhos) e a permissão do repositório: continuam a depender de câmaras ou do dono do repositório.

## Achados laterais úteis para a vigilância
Atos recentes nos resumos do DR: alteração simplificada do PDM de Almada (11/12/2026), revogação de seis PP de Alcochete em participação preventiva (27/11/2026), alteração do PDM de Loures e de Setúbal e de Oeiras, revisão do PDM de Sintra (participação até janeiro) e da Amadora (prazo até 29/05/2027), revisão PDM Palmela publicada em setembro (por confirmar). Fonte: https://territorio.substack.com (resumos quinzenais; boa alternativa ao DR para a monitorização automática).
