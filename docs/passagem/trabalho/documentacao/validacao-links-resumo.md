# Validação de links — resumo e nota de integração

Âmbito: 870 links (773 falhados/por validar em `data/aml-document-access-verification.json` + 97 das bibliotecas sem verificação). Os ~2 100 PDF já confirmados não foram repetidos.

## Resultado
- bloqueado_a_bots_site_responde_403: 502
- inconclusivo_timeout_ou_reset: 200
- ok: 99
- inconclusivo_host_nao_permitido_no_ambiente: 58
- certificado_invalido_no_servidor: 4
- dns_nao_resolve: 3
- url_malformado_corrigir_no_inventario: 2
- em_falta_provavel: 2

## Leitura crítica
- **Lisboa (501):** o site responde 403 a scripts; não prova falta de documento (WebFetch abre as páginas). Falta confirmar num navegador.
- **Inconclusivo (host não permitido / timeout):** este ambiente só liberta alguns hosts; não se conclui nada sobre Mafra, Moita, Loures, Cascais, Sintra, Odivelas (geo), Montijo (mtgeo), Oeiras interativa. Servicos DGT (WMS GetCapabilities, não documentos) deu timeout.
- **Certificado inválido:** ssaigt.dgterritorio.pt serve um certificado que não corresponde ao nome. Erro do servidor; não se desativou a verificação TLS.
- **Falta provável (2):** cm-loures (URL com domínio duplicado, malformado) e sesimbra rmtcau2020.pdf. Procurar nova URL.
- Os 99 links (sobretudo DRE, Mun. Setúbal, Sintra cloud) estão ok.

## Integração (Codex)
Ficheiro: `validacao-links.json`. Mesmos campos de `results[]` de `aml-document-access-verification.json` (url, municipalities, sources, priority, http, contentType, finalUrl, result, error), mais `classification` e `previousResult`. Fundir por `url`, substituindo apenas entradas com `classification: ok`; manter as restantes como lacuna, não como inexistência. CSV equivalente: `validacao-links.csv`.

## Segunda passagem (258 inconclusivos)
Só 9 passaram a ok e 12 deram 403 do site; 235 continuam inconclusivos (este processo não alcança esses hosts, apesar de outra sessão ter acesso). Total atual em `validacao-links.json` (campo `summary`): ok 108, 403 de bots 514, inconclusivo 235, em falta provável 4, certificado inválido 4, DNS 3, URL malformado 2. O CSV não foi atualizado; o JSON é a fonte.
