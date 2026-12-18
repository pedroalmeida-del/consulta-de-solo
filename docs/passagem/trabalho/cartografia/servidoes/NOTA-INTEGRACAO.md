# Servidões em falta: nota de integração · 2026-12-17
Nada foi escrito no repositório nem enviado a entidades. Sem custos. Formato de cópia igual ao de `dados-espelho` (`<slug>/{calc,vis}/<nivel>_<tx>_<ty>.geojson`, `index.json`, `manifest.json`).

## 1. Cheias de Odivelas (2026): já estão copiadas; atenção à versão
Já existem em `dados-espelho/odivelas`: `cheias-pgri-2026` (3 elementos), `zonas-ameacadas-cheias-ord17` (8) e, como histórico, `*-2024-historico`. Nada novo a copiar. Verificação do zip `1116PO_17RCI_SI` (SNIT) feita agora:
- O pacote é de dezembro de 2025 («17 PO – Riscos de Cheias e Inundações_AP_DEZ2025», metadados de 8/1/2026), mas as **geometrias vetoriais têm data de 2024** (`ZACheia.shp` 10/7/2024, `ZACPGRI.shp` 30/10/2024; o metadado só regista um *rename* de `03ZACheia` para `17ZACheia`). Ou seja: o vetor «2026» é, com probabilidade alta, a mesma geometria de 2024 renomeada.
- A novidade real de 2026 é um **raster** `1116PO_17RiscCI.tif` (150 MB, risco de cheias). Não foi vetorizado (sem GDAL; custo alto). Fica como passo opcional se a ficha precisar de graus de risco; para «incide ou não» o vetor chega.
- Fica **sem validação contra o serviço oficial** (a câmara de Odivelas não responde daqui). Na ficha: «cheias: carta do PDM de Odivelas (planta 17, pacote de dez. 2025)»; não afirmar «de 2026» na interface. Recomendo renomear `cheias-pgri-2026` para `cheias-pgri-pdm` ao integrar.

## 2. ICNF (áreas protegidas, ZPE, SIC): já estavam no formato; validados agora
`dados-espelho/nacional-icnf` (rnap 12, zpe 6, sic 7) já tem o formato de cópia e licença registada (PA, 17/12). Validação contra o serviço ICNF (`sigservices.icnf.pt`, consulta de ponto): **80/80 concordantes em cada camada** (50 pontos a 0–200 m de feições + 30 aleatórios na AML; pontos a <3 m de um limite excluídos). `zec` do ICNF continua com erro de contagem no servidor: usar a ZEC da DGT (abaixo). Resultado em `validacao-icnf.json`, script `icnf.py`.
Alternativa/segunda fonte: a DGT SRUP também tem `areas-protegidas`, `zec` e `zpe` (secção 3), com o ato legal por elemento.

## 3. Servidões SRUP novas (15 coleções DGT, 18 concelhos): feito
Pasta `dados-espelho-nacional-dgt-srup-outros/` (copiar para `data/cartografia/nacional-dgt-srup-outros/`). Fonte: OGC API oficial da DGT, `bbox=-9.60,38.30,-8.40,39.10` (o filtro `municipio` subestima); `mirror_arcgis.py` já corrigido (limit 200). Cada elemento traz `serv_lei`, `serv_data`, `serv_hiperligacao` (ato e diploma).

| Coleção | Tema | Elementos |
|---|---|---|
| rede-eletrica | linhas AT/MAT (REN/E-Redes) | 350 |
| rede-viaria | estradas nacionais (IP, EN, nós) | 466 |
| defesa-militar, defesa-militar-zonas | servidões militares | 60 + 66 |
| rede-ferroviaria, ...-estacoes | ferrovia | 98 + 129 |
| aeronautica | aeroportos e aeródromos | 15 |
| areas-protegidas, zec, zpe | RNAP, Rede Natura | 17, 7, 6 |
| albufeiras, aquiferos | albufeiras, captações | 4, 114 |
| arvores-areal, arvores-point | árvores de interesse público | 2, 135 |
| marcos-geod | marcos geodésicos | 770 |

Tamanho: 7,8 MB gzip no total (calc+vis), tile máx. 89 KB gzip. Regressão e FALHAS: 15 alterações, 0 falhas.
**Validação** contra o OGC da DGT (script `valida.py`, resultados `validacao.json` e `validacao-pontos-linhas.json`): por camada, 60–80 pontos (a 0–150 m de feições e aleatórios), comparando o que o serviço devolve numa janela de ~60 m com o espelho; pontos a <3 m de limite de polígono ignorados; para linhas e pontos, acerto a ≤5 m. **0 divergências em 15/15 camadas** (ignorados 0–12 por camada, só junto a limites). Ressalva: validei contra o mesmo serviço de origem (integridade da cópia, não verdade do terreno).
Leitura: as linhas têm fiabilidade de presença, não de faixa. A matriz `bloco4/servidoes-matriz.json` já diz que só presença e parecer são seguros; mostrar «Servidão X: pedir parecer a Y» e uma distância só quando o diploma estiver auditado. Elétrica: DL 43 335/1960 (art. verificado pelo auditor do bloco 4); estradas: confirmar faixas no diploma antes de as mostrar em metros.
Não coberto aqui: gasodutos (sem dados), ruído fora de Lisboa, domínio hídrico (margem), perigosidade de incêndio (já tratada à parte). Zero numa coleção não prova ausência: a ficha deve dizer «sem servidão cartografada na fonte DGT», não «não existe».

## 4. Estacionamento de Sintra: vigência (decisão)
**Aplica-se o RUES de 2025 (Aviso 15347/2025/2, DR 2.ª série n.º 117, 20/6/2025), art. 39.º e Anexo III; os «arts. 36.º e 39.º» são do RUES, não do PDM.** Fundamento no texto lido (`bloco4/sintra-rues-aviso-15347-2025-texto-dr.txt`):
- O PDM de Sintra (RCM 7-B/2020), art. 130.º, não fixa quantidades: exige estacionamento «nos termos do disposto no RUES». Não há conflito PDM/RUES; o RUES é o instrumento a que o PDM remete.
- Entrada em vigor: 5 dias após publicação (≈ 25/6/2025). O RUES de 2025 revoga expressamente o de 2016 (Aviso 1267/2017) (art. final, linha 8198 do texto). Qualquer valor do regulamento antigo está fora.
- Art. 39.º n.º 1: parâmetros no Anexo III; n.º 2: mínimo de 1 lugar privado por fogo; critérios por Ac e tipologia; n.º 3: o critério de estudo de mobilidade não se aplica a espaços urbanos de baixa densidade; n.º 4: dotação abaixo do Anexo III ⇒ compensação (art. 138.º). Art. 36.º n.º 3: lugares públicos (1/500 m²) só em loteamento ou impacte relevante; arredondamento no art. 14.º n.º 3 (corrigido pelo auditor do bloco 4).
- Valores: ≤T1 1, T2 2, T3–T4 3, ≥T5 4 lugares/fogo; sem tipologia 1/75 m² (mín. 1/fogo). Coincidem com os que a app já usa.
**Por confirmar (sem alterar a decisão):** se o RUES teve alteração posterior a 20/6/2025 (não pesquisado no DR; a vigilância SNIT/DR existente cobre); dispensa/compensação deve ser reconfirmada antes de a mostrar. Ajuste na app: `regras/municipios/sintra.json` passa de «sem suporte» para «suportado: RUES art. 39.º e Anexo III», com a nota de remissão do art. 130.º do PDM.

## Ficheiros
`dados-espelho-nacional-dgt-srup-outros/` (dados), `mirror_sources_nacional_dgt_srup_outros.json`, `valida.py`, `icnf.py`, `validacao*.json`, `run1.log`.
## Passos para o thread de desenvolvimento
1. Copiar `dados-espelho-nacional-dgt-srup-outros` → `data/cartografia/nacional-dgt-srup-outros` e acrescentar as fontes ao workflow semanal (`mirror_sources_nacional_dgt_srup_outros.json`, já corrigido).
2. Carregar as camadas por quadrícula como as outras; a app já consulta estas SRUP em direto: usar a corrida cópia/oficial.
3. Aplicar o ajuste de Sintra acima; renomear a cheias de Odivelas; ICNF e DGT zec/zpe como segunda fonte.
