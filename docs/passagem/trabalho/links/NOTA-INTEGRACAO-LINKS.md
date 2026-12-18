# Verificação dos links das fichas (17/12/2026)

Âmbito: todos os URLs presentes em `index.html` (392 URLs base, 399 com fragmento) e as 14 fontes das regras em `data/aml-pdm-parameter-rules.json`. Resultado por link em `links-fichas.csv` (link, etiqueta, estado, nota, correção proposta). Scripts: `check.py` (HTTP + PDF), `pdfcheck.py` (página e artigo), `dr.js` (Playwright no DR).

## Método
1. GET com UA honesto; PDFs descarregados, assinatura `%PDF`, nº de páginas e `#page=N` ≤ total.
2. PDFs com artigo na etiqueta: texto das págs N-1..N+1 contém o artigo (30 verificados; 2 «falhas» eram só «Artigo 66.o» vs «º», conferidos: certos). 4 PDFs digitalizados (Seixal avisos 26938 e 27722/2025, Palmela alvarás 176 e 079 p.3) conferidos à vista: corretos.
3. DR (`/dr/detalhe/...`, SPA): 33 páginas abertas com Chromium e confirmado que o título contém o número do ato do URL. Mais 23 já tinham fragmentos extraídos (`data/legal-sections`).

## Resultado
- Nenhum link de documento mostrado na ficha está partido ou aponta para o documento errado, nos que foi possível testar: 42+30 PDFs, 56 atos do DR.
- 197 URLs respondem 200 mas são páginas HTML ou serviços; só o acesso foi confirmado, não o conteúdo.
- Não verificáveis a partir do contentor (não são prova de erro): 39 com HTTP 403 (Lisboa e Cascais com anti-bot, serviços ArcGIS de Palmela, Loures, Montijo, Seixal e Sintra que exigem permissão); 15 com ligação reiniciada (Mafra, Oeiras, Odivelas, Sesimbra); 3 com falha TLS (geoportal.cm-barreiro.pt, servicosonline.cm-seixal.pt); 2 HTTP 517 (Oeiras). A tentativa de abrir Lisboa, Cascais e Mafra com navegador foi bloqueada pelo modo automático, por isso não foi repetida.
- Prefixos montados em código (sem ID): `alvara_079_`, `alvara_247`, `diariodarepublica.pt/dr/detalhe/`, `.../aviso/`, `.../fileadmin/` dão 404 ou erro sozinhos; só importa se algum caso os mostrar sem o sufixo.

## Correções propostas
Nenhuma alteração ao repositório é necessária pelo que foi testado. Para o turno de escrita: (a) se a ficha mostrar `geoportal.cm-barreiro.pt` ou `servicosonline.cm-seixal.pt`, confirmar no navegador o certificado; (b) as 4 páginas `cascais.pt/…unidade-de-execucao…` e as de `lisboa.pt` só PA/navegador as pode confirmar.

## Lacunas
Sem entradas novas para o registo de lacunas: os links não verificáveis têm bloqueio do próprio site, não do documento, e o DR/PDF equivalente está confirmado quando existe.
