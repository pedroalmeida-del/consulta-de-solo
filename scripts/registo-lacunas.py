"""python -m pip install XlsxWriter==3.3.5"""
import argparse
import csv
import datetime
import io
import json
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

import xlsxwriter

docs = Path(__file__).resolve().parents[1] / "docs"
out = docs / "registo-lacunas.xlsx"
parser = argparse.ArgumentParser()
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
buf = io.BytesIO()
book = xlsxwriter.Workbook(buf, {"in_memory": True})
book.set_properties({"created": datetime.datetime(2026, 12, 17)})
labels = ["Concelho", "Lacuna", "Categoria", "Fontes consultadas", "Resultado inicial",
          "Dificuldade (%)", "Impossível sozinho?", "Entidade", "Impacto", "Registo",
          "Notas", "Ação pedida na abertura", "Registado por", "Resolução",
          "Método e reservas", "Resolvido por", "Modelo e esforço"]
widths = [22, 43, 22, 42, 48, 16, 20, 28, 14, 16, 48, 48, 18, 16, 62, 18, 29]
seen = set()
formats = {}
for suffix, name, color, size in [("", "Bloqueios", "#183B56", 13),
                                   ("-historico", "Histórico", "#14665C", 17)]:
    sheet = book.add_worksheet(name)
    sheet.freeze_panes(1, 2)
    sheet.set_tab_color(color)
    sheet.hide_gridlines(2)
    sheet.set_zoom(85)
    head = book.add_format(dict(bg_color=color, font_color="white", bold=True,
                                text_wrap=True, valign="vcenter"))
    sheet.set_row(0, 40)
    for i in range(size):
        sheet.set_column(i, i, widths[i])
        sheet.write_string(0, i, labels[i], head)
    with (docs / f"registo-lacunas{suffix}.csv").open(encoding="utf-8-sig", newline="") as f:
        header, *rows = csv.reader(f)
    if len(header) != size + 1 or header[-1] != "fontes_url":
        raise ValueError(header)
    for n, row in enumerate(rows, 1):
        links = json.loads(row.pop())
        key = tuple(row[:2])
        if (len(row) != size or key in seen or not row[12] or not row[11]
                or not 0 <= int(row[5]) <= 100 or (suffix and not all(row[13:16]))
                or not links.keys() <= set("DEKO" if suffix else "DEK")):
            raise ValueError(key)
        seen.add(key)
        sheet.set_row(n, 134)
        for i, value in enumerate(row):
            url = links.get(chr(65+i))
            style = (n % 2, bool(url))
            if style not in formats:
                formats[style] = book.add_format(dict(
                    text_wrap=True, valign="top", bg_color="#EFF5F8" if n % 2 else "#FFFFFF",
                    font_color="#005E92" if url else "#19354C", underline=bool(url)))
            fmt = formats[style]
            if url:
                if urlsplit(url).scheme != "https" or not value or sheet.write_url(n, i, url, fmt, value):
                    raise ValueError((key, url))
            elif i == 5:
                sheet.write_number(n, i, int(value), fmt)
            else:
                sheet.write_string(n, i, value, fmt)
    sheet.autofilter(0, 0, len(rows), size-1)
book.close()
if args.check:
    with ZipFile(out) as a, ZipFile(buf) as b:
        if set(a.namelist()) != set(b.namelist()) or any(a.read(k) != b.read(k) for k in a.namelist()):
            raise SystemExit("Excel desatualizado. Executa sem --check.")
else:
    out.write_bytes(buf.getvalue())
print(len(seen), "registos")
