#!/usr/bin/env python3
"""Parte a grelha de alturas do edificado do LiDAR da DGT (MDS e MDT 2 m, 2024) em ficheiros de 10 km para a app ler só o que precisa.

Origem: lidar-grelha-50m-aml.json.gz (5 554 folhas de 1 km, 20x20 células de 50 m, 4 bytes por célula:
construído %, altura p50 x 4, altura p90 x 4, rugosidade x 20 (altura = MDS - MDT entre 2,5 e 150 m); origem de cada folha = canto superior
esquerdo em PT-TM06). Não guarda dados brutos. Uso:
  python3 scripts/cartografia/partir-alturas.py <lidar-grelha-50m-aml.json.gz> data/cartografia/lidar-alturas
"""
import base64, gzip, json, os, sys

def main(src, out):
    d = json.load(gzip.open(src))
    os.makedirs(out, exist_ok=True)
    parts = {}
    for t in d["tiles"].values():
        e, n = t["o"]
        g = t["g"]
        if len(base64.b64decode(g)) != 1600:
            raise SystemExit(f"folha com tamanho inesperado: {t.get('td')}")
        if not any(base64.b64decode(g)):
            continue  # folha sem dados (mar ou rio)
        key = f"{e // 10000}_{(n - 1) // 10000}"
        parts.setdefault(key, {})[f"{e}_{n}"] = g
    for old in os.listdir(out):
        if old.endswith(".json"):
            os.remove(os.path.join(out, old))
    for key, tiles in sorted(parts.items()):
        with open(os.path.join(out, key + ".json"), "w", encoding="utf-8") as f:
            json.dump({"tiles": dict(sorted(tiles.items()))}, f, separators=(",", ":"))
    index = {
        "fonte": "DGT, Centro de Dados (cdd.dgterritorio.gov.pt), Modelos Digitais de Superfície e do Terreno LiDAR de 2 m, folhas de 2024",
        "formato": "ficheiros de 10 km (chave = E/10000_N/10000 em PT-TM06); cada folha de 1 km tem 20x20 células de 50 m por linhas, de norte para sul; 4 bytes por célula: construído %, altura p50 m x 4, altura p90 m x 4, rugosidade m x 20",
        "folhas": sum(len(v) for v in parts.values()),
        "ficheiros": sorted(parts),
    }
    with open(os.path.join(out, "indice.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print(index["folhas"], "folhas em", len(parts), "ficheiros")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
