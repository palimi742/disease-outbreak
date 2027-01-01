"""Emit only aggregate detection counts from the reviewed DGE snapshot."""
import csv
import hashlib
import io
import json
import runpy
import zipfile
from collections import Counter
from pathlib import Path

mexico = runpy.run_path(str(Path(__file__).with_name("prepare-mexico.py")))
archive = mexico["INPUT"].read_bytes()
if hashlib.sha256(archive).hexdigest() != "1d034bac104981e5511a33f6fd24d24b3d8fe803a8d458c33ad6a98e9d8ac8b6":
    raise ValueError("Unreviewed DGE archive")

# Catálogo RESULTADO_PCR. Code 28 combines enterovirus and rhinovirus.
codes = {
    "rhinovirus": {"28"},
    "rsv": {"11", "20", "21"},
    "adenovirus": {"7"},
    "bocavirus": {"37"},
    "human_coronavirus": {"22", "23", "25", "26"},
    "metapneumovirus": {"29"},
    "parainfluenza": {"8", "9", "10", "32"},
}
counts = {key: Counter() for key in codes}
seen = set()
with zipfile.ZipFile(io.BytesIO(archive)) as source, source.open("COVID19MEXICO.csv") as stream:
    for row in csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig")):
        if row["ID_REGISTRO"] in seen or not "2026-01-01" <= row["FECHA_SINTOMAS"] <= "2026-12-13":
            raise ValueError("Unexpected DGE record")
        seen.add(row["ID_REGISTRO"])
        state = mexico["STATE_IDS"][row["ENTIDAD_RES"]]
        results = {row["RESULTADO_PCR"], row["RESULTADO_PCR_COINFECCION"]}
        for key, accepted in codes.items():
            if accepted & results:
                counts[key][state] += 1
print(json.dumps(counts))
