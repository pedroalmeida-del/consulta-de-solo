# Bloco 4 (2026-12-17): estacionamento por remissão e servidões

Nada foi alterado no repositório nem enviado a entidades. Sem custos. Estado: **recolhido e validado tecnicamente; não interpretado por auditor independente; não integrado na app.**

## 1. Estacionamento: o que faltava realmente

Dos 12 concelhos «sem quadro no RMUE do DR», **10 já têm o quadro no PDM** e estão em `regras/municipios/*.json` (Almada, Amadora, Barreiro, Lisboa, Mafra, Odivelas, Seixal, Sesimbra, Setúbal, Vila Franca de Xira). Não os dupliquei. Faltavam dois, onde o PDM remete para outro diploma:

| Concelho | Onde está a dotação | Ficheiro |
|---|---|---|
| Moita | PDM art. 54.º-55.º remete para a Portaria 216-B/2008 na redação da **Portaria 75/2024** (quadro I) | `estacionamento-remissoes.json` |
| Loures | RMEU 19/2012 só fixa comércio >500 m²; resto remete para a mesma Portaria | idem |
| Sintra | **RUES, Aviso 15347/2025/2, art. 39.º e Anexo III** (texto integral lido; o Anexo é tabela em texto, não imagem) | idem; texto completo em `sintra-rues-aviso-15347-2025-texto-dr.txt` |

Pontos que mudam a ficha:
- **Portaria 75/2024** (texto oficial em `portaria-75-2024-texto.txt`): moradia 1/2/3 lugares por fogo conforme a.c. (<120, 120-300, >300 m²); habitação coletiva por tipologia (T0-T1: 1; T2-T3: 1,5; T4-T6: 2; >T6: 3) ou por área média do fogo; **+20 % para estacionamento público**; habitação de custos controlados ou arrendamento acessível: 1 por fogo, +10 %; serviços 3 ou 5 por 100 m²; comércio 1/30, 1/25, 1/15 m². É supletiva (art. 3.º): só vale até o plano municipal fixar valores próprios.
- **Sintra RUES**: habitação com tipologia ≤T1: 1, T2: 2, T3-T4: 3, ≥T5: 4 lugares por fogo; sem tipologia 1/75 m² (mínimo 1/fogo); público 1/500 m² só em loteamento ou impacte relevante (art. 36.º n.º 3); arredondamento à unidade mais próxima, nunca menos de 1; compensação em numerário se a dotação não couber (arts. 33.º e 138.º). **Confirma** os valores que a app já usa para Sintra (a nota de `regras/municipios/sintra.json` dizia «sem suporte»: passa a ter suporte no art. 39.º e Anexo III). Reconfirmar dispensa/compensação antes de a mostrar.
- **Dúvida que fica**: Loures remete para a «Portaria 216-B/2008»; assumi o quadro atual (Portaria 75/2024). Auditoria independente deve confirmar antes de usar.

## 2. Servidões e restrições de utilidade pública

Ficheiro principal: `servidoes-matriz.json` (18 temas: estado vetorial, regra prática, diploma, quem dá parecer, pergunta da ficha, confiança, contagem por concelho). Contagens por interseção espacial com a CAOP 2025 em `srup-validacao.json`.

**Vetor disponível, descarregado e validado** (`srup/*.geojson`, 15 coleções DGT + 4 DGPC + pedreiras DGEG; zero geometrias em falta; 2 inválidas corrigidas com buffer(0) só no teste): áreas protegidas, ZEC, ZPE, aeronáutica, albufeiras, captações de água, árvores (área e ponto), defesa militar (servidão e zonas), rede elétrica AT/MAT, ferrovia e estações, rede viária nacional, marcos geodésicos, DGPC (restrições, imóveis, ZGP, ZEP), pedreiras (81, DGEG). Seveso: 30 pontos já em `ficheiros/sig/`.
**Parcial**: domínio hídrico (APA tem ARPSI, zonas adjacentes e marcas de cheia; falta margem). **Só indicador**: sobreiro e azinheira (COS). **Sem dados**: gasodutos; ruído fora de Lisboa (ver linhas de lacuna).

### Problemas encontrados (importantes para o pipeline e a app)
1. **`fetch_ogc` truncava a 200**: a API devolve no máximo 200 por página, e `mirror_arcgis.py` usa `limit=500` e pára quando a página tem menos de 500. Qualquer coleção com mais de 200 registos fica cortada (rede viária tem 466, marcos 770). A REN/RAN atuais não são afetadas (poucos polígonos grandes). Correção: `limit=200`, ou parar só com página vazia / `offset>=numberMatched`.
2. **O filtro `municipio` subestima** (ZEC dava 0 em todos; áreas protegidas de Cascais e Sintra davam 0, mas existem). Usar `bbox=-9.60,38.30,-8.40,39.10`, que traz tudo, e separar por concelho por interseção. `aml-ogcapi-servidoes-contagens.json` deve ser substituído por `srup-validacao.json`.
3. **DGPC devolve coordenadas 4D** `(x,y,0,null)`: quebra o `shapely`. `xy()` do pipeline já corta para 2D, mas as cópias que estavam em `ficheiros/sig/dgpc_*` não servem diretamente. Cópias limpas em `srup/dgpc_*.geojson`.
4. A app já consulta estas coleções SRUP em direto (index.html). O que esta entrega acrescenta é o espelho em quadrículas e a contagem fiável; não duplicar a consulta.

### Para a cartografia própria
`mirror_sources_nacional_dgt_srup_outros.json` (15 coleções, `param: bbox`) e `mirror_sources_nacional_dgeg_dgpc.json` (pedreiras e DGPC), no formato de `/cartografia/pipeline/`. Não corri `mirror_arcgis.py` (não escrevo no pipeline); testei só o pedido da API. Precisam da correção 1 acima. A perigosidade de incêndio (SRUP) e o SGIFR (490 mil polígonos) não foram descarregados: demasiado grandes para este passo e já tratados à parte (ver nota de cartografia).

### Regras práticas: confiança
As regras (faixas, pareceres) estão marcadas `confianca`. **Só a presença e o parecer são seguros.** Os valores em metros vêm de fontes secundárias nalguns casos (estradas 50/35/20 m; ferrovia 10 m; sobreiro 25 anos) e devem ser verificados no diploma por um auditor antes de aparecerem em metros na ficha. Sugestão para a ficha simples: mostrar «Servidão X: pedir parecer a Y», sem faixa em metros, até haver auditoria.

## 3. Lacunas reais
`registo-lacunas-proposta.csv`: 2 linhas (gasodutos; zonamento acústico fora de Lisboa), formato do registo, pedem contacto, por isso só ficam como proposta até autorizares contactos.

## Ficheiros desta entrega (`integracao/bloco4/`)
`estacionamento-remissoes.json`, `servidoes-matriz.json`, `srup-validacao.json`, `srup/*.geojson` (35 MB), `mirror_sources_*.json`, `registo-lacunas-proposta.csv`, textos de origem (Portaria 75/2024, RUES de Sintra).

---
# Fecho (2026-12-17, depois do pedido do coordenador)

## Pipeline corrigido (`/mnt/project-files/cartografia/pipeline/`)
- `mirror_arcgis.py`: `fetch_ogc` pagina agora com `limit=200` até página vazia ou `offset>=numberMatched` (antes parava se a página trouxesse menos de 500 e cortava a 200). A alteração é pequena e reversível (só essa função).
- Novo `mirror_sources_nacional_dgt_srup_outros.json` (15 coleções, `param: bbox` da AML, o que faz interseção espacial no servidor).
- **Reexecução e contagens**: corri `fetch_ogc` sobre as 15 coleções; as contagens coincidem com a descarga completa (rede viária 466, marcos 770, rede elétrica 350, rede ferroviária 98, estações 129, aquíferos 114, etc.: 15 de 15 iguais). Não corri o espelhamento completo em quadrículas (não escrevo em `dados-espelho`): fica para a Action ou para o thread da cartografia.
- **REN e RAN existentes não perdem nada**: com `bbox` as contagens são 35, 14 e 27 elementos, mas incluem concelhos vizinhos (Montemor, Cartaxo, etc.); nos 18 concelhos da AML coincidem com o espelho atual (22, 9 e 16). O filtro `municipio` continua correto para REN e RAN, que são poucos polígonos grandes por concelho. Não alterei `mirror_sources_nacional_dgt_srup.json`.

## Auditoria independente (subagente Opus, só leitura)
- **Estacionamento**: valores da Portaria 75/2024 (Moita e Loures) e de Sintra conferem com os textos. Corrigido: artigo do arredondamento de Sintra (era art. 32.º, é **art. 14.º n.º 3**), escalões «≥ 120 e ≤ 300», acrescentados indústria por escalão, turismo completo, comércio grossista, grandes superfícies, custos controlados de iniciativa pública (dotação pelas necessidades dos serviços, só a privada remete para a Portaria) e regras transversais (Ac exclui estacionamento, mínimos, raio de 300 m, compensação). Por verificar: se o quadro de comércio da Portaria tem acréscimo de público (o texto extraído não tem); a redação exata da remissão do RMEU de Loures.
- **Matriz de servidões**: corrigidos o diploma e o artigo de linhas elétricas (DL 43 335/1960), árvores de interesse público (Lei 53/2012, zona de 50 m, não DL 28 468), perigosidade de incêndio (arts. 60.º-61.º do DL 82/2021, não art. 16.º; parecer da comissão municipal de gestão integrada de fogos rurais, não do ICNF), pedreiras (distâncias fixas no Anexo II do DL 270/2001, não «definidas no licenciamento»), património (parecer vinculativo em qualquer zona de proteção; entidade passou a Património Cultural, I.P.), sobreiro (25 anos só em áreas ardidas ou cortes ilegais), ferrovia (alturas, alta velocidade, redução pelo IMT), domínio hídrico (albufeiras a 30 m, medição a partir do leito) e estradas (nós de 150 e 650 m, estradas desclassificadas). Valores de estradas e ferrovia confirmados por fontes secundárias concordantes; o texto do DR não abriu fora de navegador.
- **Sem verificação**: aeroportos, defesa, ruído, gasodutos (`confianca` baixa), e a redação de 2026 do DL 150/2015 (possível alteração pelo DL 121/2026) e do DL 107/2009.

## Portaria 75/2024 e Portaria 216-B/2008 (dúvida de Loures)
O sumário do texto oficial diz «procede à **primeira alteração** à Portaria n.º 216-B/2008» e o art. 2.º dá nova redação ao quadro I: **não revoga nem substitui**; a 216-B continua em vigor com o quadro atual. O RMEU de Loures remete para «a Portaria aplicável» (formulação dinâmica), por isso aplica-se o quadro da 75/2024. Dúvida fechada, com a ressalva de que não li a redação literal do artigo do RMEU (extrato do DR).
