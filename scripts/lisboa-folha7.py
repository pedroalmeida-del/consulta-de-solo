"""Folha 7 da CML. Python 3.12, pyshp 2.3.1, shapely 2.1.2, pyproj 3.7.2 e bsdtar.
Uso: python scripts/lisboa-folha7.py 1106_PO_07.zip municipios.json [--check]
O segundo ficheiro é a resposta GeoJSON do URL CAOP abaixo.
"""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile
import pyproj
import shapefile
from shapely import union_all
from shapely.geometry import shape, mapping
from shapely.ops import transform

parser = argparse.ArgumentParser()
parser.add_argument("zip")
parser.add_argument("municipios")
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
archive = Path(args.zip)
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
if digest != "1d734cd336f5d8986645c67b975ee5476834ce4747756e05e13a962d9e8e6e2e":
    raise ValueError("Novo pacote municipal. Rever versão, metadados e cobertura.")
source = "https://www.lisboa.pt/fileadmin/portal/temas/urbanismo/planeamento_urbano/PDM/1106_PO_07.zip"
caop = "https://ogcapi.dgterritorio.gov.pt/collections/municipios/items?bbox=-9.15,38.71,-9.1499,38.7101&f=json"
meta = dict(fonte="Câmara Municipal de Lisboa · PDM · Planta de Ordenamento 07", url=source,
            sha256=digest, limite="DGT · CAOP 2025, municípios, 1106", urlLimite=caop,
            tratamento="Interseção dos limites CML e DGT. União por zona em ETRS89/PT-TM06 e conversão para WGS84. Sem simplificação.")
project = pyproj.Transformer.from_crs(4326, 3763, always_xy=True)
municipal = json.loads(Path(args.municipios).read_bytes())["features"]
city, = [f for f in municipal if f["properties"]["dtmn"] == "1106"]
boundary = transform(project.transform, shape(city["geometry"]))
if not boundary.is_valid or abs(boundary.area - 100054324) > 10:
    raise ValueError("Rever limite DGT")

with tempfile.TemporaryDirectory() as tmp:
    package = zipfile.ZipFile(archive).extract("1106_PO_07.mpk", tmp)

    def read(name):
        def part(ext):
            return subprocess.check_output(["tar", "-xOf", package, "commondata/teste2/1106_" + name + ext])
        if b"<useLimit>Sem restri" not in part(".shp.xml") or not pyproj.CRS.from_wkt(part(".prj").decode()).equals(pyproj.CRS(3763)):
            raise ValueError(name)
        return list(shapefile.Reader(shp=io.BytesIO(part(".shp")), dbf=io.BytesIO(part(".dbf")), encoding="latin1").iterShapeRecords())

    limit, = read("LC")
    records = read("PO_07_ZONES")
    mask = boundary.intersection(shape(limit.shape.__geo_interface__))
    groups = {k: [] for k in "ABC"}
    for record in records:
        name = record.record.NOME
        geom = shape(record.shape.__geo_interface__)
        if not geom.is_valid or name != "Estacionamento - Zona " + name[-1]:
            raise ValueError(name)
        groups[name[-1]].append(geom)
    if [len(v) for v in groups.values()] != [46, 15, 2]:
        raise ValueError("Cobertura incompleta")
    zones = {k: union_all(v) for k,v in groups.items()}
    for k,v in zones.items():
        if any(v.intersection(other).area > 0.001 for label,other in zones.items() if k != label):
            raise ValueError("Sobreposição de zonas")

to_wgs = pyproj.Transformer.from_crs(3763, 4326, always_xy=True)
data = dict(meta=meta)
for k,v in dict(limite=mask, **zones).items():
    converted = transform(to_wgs.transform, v)
    if not converted.is_valid or converted.is_empty:
        raise ValueError(k)
    data[k] = mapping(converted)
content = json.dumps(data, ensure_ascii=False, separators=(",",":")) + "\n"
dest = Path(__file__).resolve().parents[1] / "data/lisboa-folha7.json"
if args.check:
    if dest.read_text(encoding="utf-8") != content:
        raise ValueError("Dados divergentes")
else:
    dest.write_bytes(content.encode())
print("46 A, 15 B, 2 C. SHA-256:", hashlib.sha256(content.encode()).hexdigest())
