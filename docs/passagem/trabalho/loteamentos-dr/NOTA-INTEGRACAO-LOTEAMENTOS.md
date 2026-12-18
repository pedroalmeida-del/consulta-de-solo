# Loteamentos a partir do Diário da República (2026-12-17)

Nada foi escrito no repositório. Ficheiros em `/mnt/project-files/loteamentos/`.

- `aml-loteamentos-dr-atos.json`: 1122 atos municipais (avisos/editais, 2.ª série e parte L) sobre loteamentos e AUGI, 16 concelhos. Campos: `municipio, ato, tipoAto, numeroAto, data, sumario, alvaras[], freguesia, local, textoObtido, url`.
- `aml-loteamentos-dr-inventario.json`: 567 alvarás distintos, agrupados por concelho, no esquema de `data/aml-loteamentos-inventory.json` (`municipio, tipo, name, alvaras, freguesia, estado, documents, checked`) + `local`.
- `linhas-registo-lacunas-propostas.csv`: 3 linhas para `docs/registo-lacunas.csv` (Almada, Alcochete, resto). O dev thread deve fundi-las e regenerar o Excel.

## Método
Pesquisa de texto integral do DR (API interna usada pelo próprio site, browser headless) com 5 expressões × 18 concelhos; texto completo dos atos obtido em 932 de 1122 (os restantes só têm sumário). Alvarás, freguesia e local extraídos por expressão regular, logo com ruído (o campo `local` é um excerto, não uma morada normalizada). Rever uma amostra antes de mostrar na ficha.

## Cobertura por concelho (alvarás distintos)
Sintra 155, Montijo 74, Cascais 65, Amadora 54, Setúbal 36, Sesimbra 32, Mafra 27, Loures 25, Palmela 22, Oeiras 18, Odivelas 17, Moita 14, Lisboa 9, Barreiro 8, VFX 7, Seixal 4. **Almada e Alcochete: 0 atos de loteamento no DR** (não é prova de ausência de loteamentos).

## Limites (importante)
- É inventário parcial: só alvarás que tiveram ato publicado (discussão pública, alteração, notificação). Não há vigência nem geometria.
- Serve na ficha como «existe/pode existir alvará de loteamento na zona: pedir certidão/planta de síntese à câmara», não como prova de incidência no ponto.
- Alguns atos só localizam por rua/lugar; para ligar ao ponto é preciso geocodificar (não feito).

## Revisão por amostra (25 alvarás)
Após limpeza: 429 de 567 alvarás têm freguesia ou local (76 %). Na amostra, ~20 de 25 estavam corretos; 3 cortados num ponto de abreviatura («Av», «n») e o resto sem local (o texto do ato não o diz). Nenhum erro de concelho ou de n.º de alvará detetado. Usar `local` só como texto de apoio, nunca para geolocalizar sem geocodificação.
