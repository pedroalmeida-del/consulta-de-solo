#!/bin/sh
# Só para usar quando a app estiver integrada e final (pedido do PA, 17/12/2026): exporta a ficha em PDF de uma amostra de casos muito diferentes.
# Uso: ./exportar-pdfs.sh [URL-base | --local <checkout>]   -> /mnt/project-files/prova/pdf-amostra/
cd "$(dirname "$0")"
IDS=$(grep -v '^#' amostra-pdf.txt | tr '\n' ',' | sed 's/,$//')
node recolher.mjs --saida /tmp/prova-pdf --so "$IDS" --pdf /mnt/project-files/prova/pdf-amostra --workers 2 ${1:+--base "$1"}
