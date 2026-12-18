# Serviços externos: o que funciona, o que bloqueia, alternativas

Estado conhecido a 16-18/12/2026. «Contentor» = ambiente de execução em nuvem; o ambiente por defeito bloqueia todos os hosts oficiais portugueses (proxy 403): usa um ambiente com **acesso total à rede** (ou a máquina do PA). Verifica sempre o estado atual antes de dar um serviço por morto: registar como «não encontrado nas fontes consultadas», nunca «não existe».

## Usados pela app em tempo real (no navegador)
| Serviço | Para quê | Notas |
|---|---|---|
| DGT OGC API (`ogcapi.dgterritorio.gov.pt`) | CRUS, SRUP (`srup_*`), REN, RAN | Filtro `municipio` sensível a maiúsculas. CRUS: 429 para `offset ≥ 1000`; paginar por bbox (<900). |
| SNIT (`snit-sgt.dgterritorio.gov.pt`) | Instrumentos, atos, plantas, WMS de PP/PU | API pública JSON (`GetInstrumentsAsync`, `GetEasementsAsync`, `GetImageAsync`); diplomas em `/SNIT/Diplomas/`. WMS dá limites mas não zonamento. |
| DGT cadastro e ortofoto 2025 | Prédio e satélite | |
| APA (`sniambgeoogc`) | ARPSI (cheias), Seveso | |
| Património Cultural (`geo.patrimoniocultural.gov.pt`) | Imóveis, ZGP, ZEP, restrições | CORS aberto. Sítios arqueológicos a 50 m: por integrar. |
| ICNF, Rede Natura, incêndio (DGT) | Áreas protegidas, perigosidade | Perigosidade não cobre Setúbal (tratado como «por confirmar»). |
| Serviços municipais (Palmela, Seixal, Oeiras, Setúbal, Almada, Odivelas, Loures WMS `PDM_Condicionantes_2025_WMS`, Mafra, Montijo…) | Condicionantes, planos, lotes | Instáveis; por isso a app tem **cópia própria** em `data/cartografia/` (53 camadas) com leitor `lpMirrorRead`. |
| OpenStreetMap / Nominatim | Mapa base, pesquisa | Apenas mapa base e geocodificação. |
| GitHub Pages | Alojamento | |

## Bloqueios conhecidos
| Serviço | Problema | Alternativa / decisão |
|---|---|---|
| `infogeo.dgterritorio.gov.pt` | Certificado expirou a 17/12 12:54Z (AUGI DGT e regime florestal falham) | Falha tratada como «por confirmar» (`lpSecondaryIds`). Reverificar. |
| `www.lisboa.pt` | Cloudflare (bot) devolve 403: **não é documento em falta**. Zip de estacionamento (folha 7) e PDF de taxas de Lisboa só num navegador normal | PA descarrega (ver [MAOS-DO-PA.md](MAOS-DO-PA.md)). Não contornar o bloqueio. |
| `oeiras.pt` | HTTP 517 | PA descarrega a tabela de taxas; entretanto, avisos pelo DR. |
| `ssaigt.dgterritorio.pt` | Certificado inválido | Descarga pontual com `--insecure` e validação de conteúdo (permitido pelo PA, nunca no runtime). |
| `snit-mais …/SRUP/` | 401 | Usar o OGC da DGT (espelho em `data/cartografia/nacional-dgt-srup-outros`). |
| Loures `geoweb1.cm-loures.pt` | Token (499) | Usar o WMS `PDM_Condicionantes_2025_WMS` e o depósito SNIT 64/2025 (REN). |
| Alcochete `munigeo.cm-alcochete.pt` | Token | Sem alternativa pública: lacuna. |
| Sintra SIG | Timeout | Cópia/WMS; avisos no DR. |
| Mafra | TLS reset no site | Camadas pela cópia própria. |
| `sig.cm-seixal.pt` | Inacessível por WebFetch | Playwright/curl; avisos em `cm-seixal.pt` são imagem (`pdftoppm` + leitura visual). |
| Palmela SIG | Página de bloqueio (PDM-010); CORS falha no contentor | Cópia própria e `palmela-lotes-parametros.json`; testar com `page.route` + `fetch` do Node. |
| INE (BGRI, Censos) | 403 no contentor | LiDAR 50 m para a envolvente. |
| Overpass (OSM) | Inacessível | `api.openstreetmap.org/api/0.6/map` funciona; só 3 de 18 pontos têm `building:levels`: não serve. |
| `dre.tretas.org` | 403 | DR oficial. |
| `diariodarepublica.pt` | SPA (HTTP 200 não valida) e WebFetch vem vazio | PDF completo: `https://dre.pt/application/conteudo/<id>` (`curl -L`, depois `pdftotext -layout`). Pesquisa: Playwright, escrever na caixa de pesquisa (~50 resultados por consulta). RSS diário: `files.diariodarepublica.pt/rss/serie1.xml` e `serie2.xml`. Resumos quinzenais: `territorio.substack.com/api/v1/archive?sort=new&limit=25`. |
| DGT LiDAR / MDT (`cdd.dgterritorio.gov.pt`) | MDT completo precisa de conta do PA | Grelha de 50 m já derivada (`data/cartografia/lidar-*`). |
| Alguns hosts | `curl` com User-Agent de browser é bloqueado | Usar UA honesto (`consulta-de-solo-doc-collector`). |

## Serviços de terceiros
- **pdms.pt** (API grátis `https://pdms.pt/api/query?lat=&lon=`, NDJSON) e outros concorrentes: só para comparar; ver `trabalho/concorrencia/`. UrbanCheck: conta e chave do PA, **não usar** (nunca clicar «Ativar API»; sem custos).
- Sem custos: não usar APIs com faturação adicional.
