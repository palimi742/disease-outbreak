"""Prepare aggregate-only USMER classification shares; no patient records leave this script."""
import collections
import csv
import datetime as dt
import io
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/raw/dge/influenza/datos-abiertos-2026-12-14.zip"
OUTPUT = ROOT / "src/data/surveillance/mexico-influenza.json"
SOURCE = "https://www.gob.mx/salud/documentos/datos-abiertos-152127?idiom=es"
# DGE entity catalog codes -> IDs in north-america-regions.json.
STATE_IDS = dict(zip([f"{n:02}" for n in range(1, 33)], [
    "MX-AGU", "MX-BCN", "MX-BCS", "MX-CAM", "MX-COA", "MX-COL", "MX-CHP", "MX-CHH",
    "MX-CMX", "MX-DUR", "MX-GUA", "MX-GRO", "MX-HID", "MX-JAL", "MX-MEX", "MX-MIC",
    "MX-MOR", "MX-NAY", "MX-NLE", "MX-OAX", "MX-PUE", "MX-QUE", "MX-ROO", "MX-SLP",
    "MX-SIN", "MX-SON", "MX-TAB", "MX-TAM", "MX-TLA", "MX-VER", "MX-YUC", "MX-ZAC",
]))
SETTINGS = {"1": "outpatient", "2": "hospitalized"}


def prepare(rows, names):
    groups = collections.defaultdict(collections.Counter)
    periods = set()
    updates = set()
    seen = set()
    input_rows = usmer_rows = 0
    for row in rows:
        input_rows += 1
        if row["ID_REGISTRO"] in seen:
            raise ValueError("Duplicate patient record ID")
        seen.add(row["ID_REGISTRO"])
        updates.add(dt.date.fromisoformat(row["FECHA_ACTUALIZACION"]))
        if row["ORIGEN"] != "1":
            continue
        usmer_rows += 1
        code = row["ENTIDAD_RES"]
        if code not in STATE_IDS:
            raise ValueError(f"Unknown residence state: {code}")
        if row["TIPO_PACIENTE"] not in SETTINGS:
            raise ValueError("Unknown patient setting")
        classification = row["CLASIFICACION_FINAL_FLU"]
        if classification not in {"3", "4", "5", "6", "7"}:
            raise ValueError("Unknown influenza classification")
        onset = dt.date.fromisoformat(row["FECHA_SINTOMAS"])
        end = onset + dt.timedelta(days=(5 - onset.weekday()) % 7)
        periods.add(end)
        for setting in [SETTINGS[row["TIPO_PACIENTE"]], "pooled"]:
            groups[(code, end, setting)][classification] += 1
    if len(updates) != 1:
        raise ValueError("Expected one snapshot update date")
    snapshot = updates.pop()
    observations = []
    for end in sorted(periods):
        for code, area_id in STATE_IDS.items():
            for setting in ["outpatient", "hospitalized", "pooled"]:
                c = groups[(code, end, setting)]
                denominator = c["3"] + c["7"]
                observations.append({
                    "areaId": area_id, "areaName": names[area_id], "countryCode": "MEX",
                    "periodStart": str(end - dt.timedelta(days=6)), "periodEnd": str(end),
                    "patientSetting": setting, "confirmed": c["3"], "negative": c["7"],
                    "classified": denominator, "suspected": c["6"], "invalid": c["4"],
                    "unprocessed": c["5"], "reported": sum(c.values()),
                    "value": round(100 * c["3"] / denominator, 2) if denominator else None,
                    "status": "valid" if denominator else "no_classified_cases",
                    "smallSample": 0 < denominator < 100,
                })
    available = [end for end in sorted(periods) if end <= snapshot - dt.timedelta(days=7)]
    return {
        "schemaVersion": 1, "metricId": "mexico_classified_share",
        "metricName": "Influenza-confirmed share of classified USMER cases (%)",
        "formula": "100 * classification_3 / (classification_3 + classification_7)",
        "source": {"name": "Mexico DGE / SISVER", "url": SOURCE, "snapshotDate": str(snapshot)},
        "scope": "USMER only; residence state; symptom-onset week; unique case records.",
        "caveat": "Classification-based case share, not verified influenza specimen positivity or population prevalence. Laboratory pathways and sampling differ. All results are provisional.",
        "defaultPeriodEnd": str(available[-1]) if available else str(max(periods)),
        "defaultPeriodPolicy": "Latest onset week ending at least 7 days before snapshot; this delay is not a completeness guarantee.",
        "periods": [{"periodStart": str(end - dt.timedelta(days=6)), "periodEnd": str(end),
                     "inProgressAtSnapshot": end >= snapshot} for end in sorted(periods)],
        "audit": {"inputRows": input_rows, "usmerRows": usmer_rows},
        "observations": observations,
    }


def main():
    geometry = json.loads((ROOT / "src/data/geography/north-america-regions.json").read_text())
    names = {r["id"]: r["properties"]["name"] for r in geometry["objects"]["regions"]["geometries"]
             if r["properties"]["adm0_a3"] == "MEX"}
    if set(names) != set(STATE_IDS.values()):
        raise ValueError("DGE mappings do not cover the 32 Mexican shapes")
    with zipfile.ZipFile(INPUT) as archive:
        with archive.open("COVID19MEXICO.csv") as binary:
            data = prepare(csv.DictReader(io.TextIOWrapper(binary, encoding="utf-8-sig")), names)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Prepared {len(data['observations'])} aggregate state/week/setting records. Snapshot: {data['source']['snapshotDate']}; default week ending: {data['defaultPeriodEnd']}")


if __name__ == "__main__":
    main()
