#!/bin/bash
# Consulta a API gratuita pdms.pt por ponto (1 pedido/1,5 s); guarda NDJSON por terreno
OUT=/mnt/project-files/prova/independente/lote2/concorrentes/pdms
while IFS=$'\t' read id lat lon; do
  [ -s "$OUT/$id.json" ] && continue
  curl -s -m 60 "https://pdms.pt/api/query?lat=$lat&lon=$lon" > "$OUT/$id.json"; sleep 1.5
done < /tmp/w/coords_all.tsv
