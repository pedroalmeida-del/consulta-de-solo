# Cartografia própria

Cópias datadas das camadas oficiais que a ficha consulta por ArcGIS, em quadrículas estáticas (`data/cartografia/<conjunto>/<camada>/calc/<nível>_<tx>_<ty>.geojson`). A app lê `data/cartografia/indice.json` para saber que camadas têm cópia.

- **REN e RAN da DGT (OGC API, `nacional-dgt-srup`)**: camadas `renv`, `renl` e `ranv`, com chave igual ao URL da coleção e modo reserva. Só respondem se a seleção estiver inteira nos 18 concelhos da AML.
- **Reserva** (DGT, APA, Lisboa, Mafra, Montijo, Palmela): o serviço oficial tem 4 s para responder por inteiro. Se falhar ou demorar, serve a cópia.
- **Corrida** (Loures, Seixal): a cópia é pedida ao mesmo tempo e o oficial tem 1,5 s. Se o oficial responder, prevalece e confirma a cópia.
- A cópia e o oficial comparam-se por número de elementos, identificadores e atributos comuns (normalizados; sem geometria, datas nem objetos). Uma divergência deixa a camada «por confirmar» e, até recarregar a página, essa camada usa só o oficial. No perímetro, a nota do ecrã e do PDF acumula todas as divergências tardias e a linha da camada fica marcada «PARCIAL · por confirmar».
- A ficha e o PDF dizem, numa linha, quantas camadas vieram da cópia, de que entidade e com que data.

## Atualizar

1. `python3 scripts/cartografia/mirror_arcgis.py scripts/cartografia/mirror_sources_<conjunto>.json <pasta>/<conjunto>` recolhe e valida cada camada (campos, número de elementos, área e extensão dentro de ±2 %).
2. `node scripts/cartografia/importar-copia.mjs <pasta> [--todas | --conjuntos=a,b]` copia as camadas que a app usa. Com `--conjuntos` (ou `--todas`), os conjuntos indicados entram por inteiro como «cópia pura» (camadas que a app ainda não consulta por serviço, por exemplo `nacional-dgt-srup-outros`, `nacional-icnf`, `odivelas`); um `FALHAS.json` só exclui as camadas que lista. Camadas com o mesmo conteúdo guardam-se uma vez. Nunca apaga: conjuntos, camadas e quadrículas publicados que não venham na origem mantêm-se. Valida todas as camadas do conjunto antes de escrever; se uma faltar ou uma camada já publicada trouxer outro número de elementos (ou partilhar quadrículas com uma camada que não vem na origem), o conjunto mantém a versão publicada e o comando sai com código 1. Uma camada nova que não traga todos os elementos da fonte (por exemplo, registos sem geometria) não entra.
3. `node scripts/cartografia/build-indice.mjs` refaz o índice.
4. `node scripts/validate-map.mjs` confere índice, quadrículas e regras. `node scripts/test-cartografia-live.mjs` prova no navegador, com rede real, a sinalização de divergências.

Os conjuntos nacionais estão recortados à AML (`bbox` no ficheiro de fontes). Fora do recorte a cópia não responde.

A cópia da DGT (AUGI e regime florestal) foi recolhida em 17/12/2026 com o certificado do servidor expirado e validada em conteúdo. O manifesto regista-o em `tls_verificado`. A recolha normal usa sempre verificação TLS.

## Atualização semanal

`.github/workflows/atualizar-cartografia.yml` corre à segunda-feira (04:00 UTC) e pode ser lançada à mão. Recolhe para uma pasta temporária, valida cada camada contra a versão publicada, corre a regressão de pontos fixos, importa, refaz o índice e corre o validate-map. Se algo mudou (incluindo ficheiros novos, por `git status --porcelain`) e tudo validou, abre um pull request para revisão; nunca faz merge. Se uma validação falhar, abre uma issue com o relatório e não altera nada. Um conjunto com falhas de recolha mantém a versão publicada por inteiro. A DGT (infogeo) é opcional enquanto o certificado do servidor estiver expirado.

Para a Action poder abrir o pull request, o repositório tem de permitir «Allow GitHub Actions to create and approve pull requests» (Settings → Actions → General). Sem isso, o passo falha e a cópia publicada mantém-se.
