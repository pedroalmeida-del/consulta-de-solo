# Nota de integração para o Codex (2026-12-16)

Nada foi alterado no repositório. Tudo está em `/mnt/project-files/documentacao/`. Os ficheiros de `integracao/` usam os nomes de campo dos inventários de `data/`.

| Ficheiro novo | Destino sugerido em `data/` | O que traz | Campos |
|---|---|---|---|
| `aml-snit-instruments.json` | novo; complementa `aml-snit-reconciliation.json` | Lista nominal oficial do SNIT: 305 registos (283 instrumentos + 22 registos de REN). Por instrumento: atos com número, data, depósito e ligação; plantas e legendas. `snigCandidateId` liga cada um dos 183 PDM/PU/PP em vigor ao candidato SNIG do repositório (182 correspondências exatas, 1 aproximada, 0 por ligar). | `snitId, type, title, snitStatus, municipios, acts[], sheets[], snigCandidateId, matchQuality` |
| `aml-document-library-snit.json` | novo, ou juntar `records` a `aml-document-library-supplement.json` | 3233 referências DGT (768 diplomas, 2322 plantas e legendas, 143 vetores). 3148 descarregadas com assinatura e sha256. | `municipio, topic, zone, title, url, source, kind, legalStatus, status, note, published, technicalAccess, technicalHttp, technicalChecked, sha256` + `officialLink, localFile, bytes, inRepo` |
| `aml-document-library-dr.json` | juntar `records` a `aml-document-library.json` ou ao suplemento | 449 atos do Diário da República por concelho (ARU, RMUE, taxas, medidas preventivas, REN, unidades de execução, art. 199.º), 396 sem referência no repositório. | esquema de `aml-document-library.json` + `emitter, inRepo, zone` (tema da pesquisa) |
| `aml-srup-ren-ran-vectors.json` | complementa `aml-srup-national-source-catalog.json` e `aml-pdm-ren-source-catalog.json` | Cobertura vetorial REN (áreas e linhas) e RAN por concelho na API da DGT, com ato e data. | `colecao, municipio, registos, ato, data, url, ficheiro` |
| `palmela-alvaras-documentos.json` | complementa `palmela-loteamentos-sig.json` | 111 PDF de 11 alvarás (079, 125, 175, 176, 204, 209, 218, 220, 247, 252, 268), incluindo versões anteriores de plantas obtidas pelo padrão de nomes do SIG. | `alvara, url, http, pdf, bytes, sha256, origem, novo_no_repositorio` |
| `snit-api-raw.json` | não integrar; prova reproduzível | Resposta integral da API do SNIT. | — |

## Regras de leitura
- `legalStatus: publicacao_confirmada` nas referências SNIT significa que a DGT lista o instrumento como em vigor e o ato como parte da sua dinâmica. Não certifica artigo, incidência nem alterações posteriores. Histórico do SNIT ficou como `historico_procedimento`.
- `url` é o endereço que respondeu. A DGT publica os diplomas em `snit-mais.dgterritorio.gov.pt` e as plantas de depósito em `ssaigt.dgterritorio.pt` (certificado inválido); os mesmos ficheiros respondem em `snit-sgt.dgterritorio.gov.pt` (pasta `/SNIT/Diplomas/` e `/api/Instrument/GetImageAsync?url=`). `officialLink` guarda o endereço original.
- `inRepo` foi calculado por ligação ou nome de ficheiro (SNIT) e por ligação ou número do ato (DR). Rever antes de fundir para não duplicar.
- Os 82 diplomas com `http_error` são atos de REN na pasta `/SRUP/` da DGT, que devolve 401. O número e a data do ato estão em `aml-snit-instruments.json`; o PDF existe no Diário da República.
- A pesquisa no DR só leu a primeira página (25 resultados) de cada pesquisa. Zero resultados não prova inexistência (por exemplo, ARU de Lisboa).

## Reprodução
API pública do SNIT: `POST https://snit-sgt.dgterritorio.gov.pt/api/Instrument/GetInstrumentsAsync` com `{"regionsMunicipalitiesSelected":["<dtcc>"],"allRegionsMunicipalitiesSelected":false,"typesSelected":[...],"allTypesSelected":true,"statusSelected":1|2}`; REN em `/api/Easement/GetEasementsAsync`. Vetores SRUP: `https://ogcapi.dgterritorio.gov.pt/collections/{srup_ren_areal|srup_ren_linear|srup_ran}/items?municipio=<NOME>`.

---
# Segunda passagem (2026-12-17)

Sem contacto com entidades, sem custos, sem alterações ao repositório. Pedidos com User-Agent identificado (`consulta-de-solo-doc-collector`), sem contornar bloqueios. Distinguir sempre: recolhido, validado, interpretado, integrado. Nada abaixo está validado, interpretado ou integrado na app.

| Ficheiro novo | O que traz |
|---|---|
| `aml-document-library-municipios.json` | 892 ligações a documentos dos sites de Cascais, Moita, Amadora, Barreiro, Alcochete, Montijo, Vila Franca de Xira e Loures (e 1 de Sintra), não presentes nos inventários de `data/` por URL. 343 descarregados (`localFile`, `sha256`, PDF confirmado), os restantes ficam como ligação verificada. Tema atribuído por palavras no URL/título (heurística, rever). Campos: `municipio, topic, title, url, http, contentType, bytes, lastModified, checkedUtc, localFile, sha256, status, validated, interpreted, inApp` |
| `aml-ogcapi-servidoes-contagens.json` | Registos SRUP por concelho na API da DGT (áreas protegidas, árvores, aeronáutica, albufeiras, aquíferos, defesa, ZPE/ZEC, perigosidade de incêndio, rede viária/ferroviária/elétrica). Ver `aviso`: o filtro `municipio` é sensível a maiúsculas e depende da coleção; 0 não prova ausência. |
| `aml-fontes-nacionais-sig.json` | Serviços e ficheiros: DGPC Atlas (restrições 143, património imóvel 974, ZGP 414, ZEP 156), APA ARPSI/PGRI (4), Seveso (30), marcas de cheia, zonas adjacentes, POC; Seixal camada 957. Ficheiros em `ficheiros/sig/` com sha256. |
| `validacao-links-recheck-2026-12-17.json` | Reteste das 235 ligações inconclusivas. |

## Resultados do reteste
- 165 serviços WMS da DGT (`servicos.dgterritorio.pt`): continuam sem resposta (timeout) deste ambiente; não é prova de falha para o utilizador.
- 3 ligações marcadas "DNS não resolve" respondem 200 PDF (Cascais ppbrisa, 2 de Setúbal Vale Florete): reclassificar como ok.
- 4 "em falta provável": 404 confirmado (Loures URL duplicada, Odivelas regulamento 10726, Sesimbra rmtcau2020). Não encontrado nas fontes consultadas; procurar nova URL.
- 517 do site (Oeiras): mantém-se; ligação recusada: Mafra (`cm-mafra.pt` reinicia a ligação TLS), Sintra SIG (`sig.cm-sintra.pt`, timeout).

## Serviços SIG municipais testados (Codex, ponto 1)
- Seixal `sig.cm-seixal.pt` e Palmela `geoportal.cm-palmela.pt`: respondem rápido (0,3-1,5 s) a `?f=json` e consultas.
- Loures `geoweb1.cm-loures.pt`: a listagem de pastas abre, mas todos os serviços de `Publica` devolvem 499 "Token Required". Não se tentou obter token.
- Sintra `sig.cm-sintra.pt`: timeout a 30 s também desta rede. Mafra: ligação reiniciada.
- Seixal camada 957 (Loteamentos): 478 polígonos, um por processo (`id_lot` tipo `30A82`, `alvara`, `ano_alvara`, `TIPO_PROCEDIMENTO`), sem lotes individuais nem campo de documento. O "processo 30A82" é o alvará 8/88 (1988, licenciamento, origem cartografia).
- Palmela 209/247/252: todos os nomes prováveis do padrão do geoportal (`alt1..5`, `adt1..5`, plantas) dão 404 (ver `ficheiros/palmela/_indice.json`). Não encontrado nas fontes consultadas.

## REN/RAN
Sem novas fontes oficiais abertas para Alcochete, Montijo e Barreiro: a API OGC da DGT só tem `srup_ren_areal`, `srup_ren_linear` e `srup_ran`; dados.gov.pt sem resultados relevantes. Registar como lacuna "não encontrada nas fontes consultadas (SNIT, DGT OGC, dados.gov.pt)", sem concluir ausência de REN.

## Lacunas desta passagem
Diário da República além dos 25 primeiros resultados (precisa de navegador); mapas de ruído e zonamento acústico; Mafra (site recusa ligação); sites de Loures com 124 PDF por classificar (só 16 relacionados com planos descarregados); Sintra sem documentos urbanísticos encontrados por rastreio (127 páginas). Armazenamento do projeto a 9,9 de 10 GB: restantes ligações ficam por descarregar.

## Adenda (2026-12-17, fim da segunda passagem)
- `aml-document-library-dr-2.json`: 723 atos do Diário da República com emitente = município (18 concelhos × 8 temas, 50 resultados mais relevantes por pesquisa, via navegador headless; a API/dados abertos do DR não expõe pesquisa pública). 604 sem correspondência por URL no que já existia (comparação por URL: pode sobrestimar; rever por número do ato). Lisboa (5) e Moita (1) com poucos resultados por emitente: não encontrado nas fontes consultadas, repetir com outros termos. Pesquisa não exaustiva (`searchTotal` mostra o total).
- `manifesto-ficheiros-removidos-snit.json`: 2298 rasters de plantas e legendas do SNIT removidos (4,5 GB) para libertar espaço. Tem URL oficial, tamanho, sha256 do ficheiro removido e método de recuperação (`GetImageAsync` com o URL codificado; devolve JPEG reencodado, bytes diferentes). Mantidos: diplomas, vetores, ficheiros municipais, Palmela, Seixal, relatórios. O sha256 em `aml-document-library-snit.json` não coincidia com os ficheiros locais: não usar para verificação.
- Mapas de ruído: Lisboa publica SHP no portal de dados abertos (dados.cm-lisboa.pt, conjunto «mapa-do-ruido», Lden/Ln 2020, CC-BY) e a APA publica PDF do aeroporto e da aglomeração de Lisboa; outros concelhos não encontrados nas fontes consultadas (pesquisa web e serviços APA/DGT). Não descarregado.
- Espaço no projeto após limpeza: `ficheiros/` com 5,8 GB.
