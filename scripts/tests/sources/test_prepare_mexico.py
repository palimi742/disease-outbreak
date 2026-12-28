import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("prepare_mexico", Path(__file__).resolve().parents[2] / "prepare" / "prepare-mexico.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
NAMES = {value: value for value in module.STATE_IDS.values()}


def case(identifier, classification, setting="1", origin="1"):
    return {"ID_REGISTRO": identifier, "ORIGEN": origin, "ENTIDAD_RES": "26",
            "TIPO_PACIENTE": setting, "CLASIFICACION_FINAL_FLU": classification,
            "FECHA_SINTOMAS": "2026-12-01", "FECHA_ACTUALIZACION": "2026-12-14"}


class MexicoPreparationTests(unittest.TestCase):
    def test_setting_denominators_exclusions_and_pooling(self):
        rows = [case("a", "3"), case("b", "7"), case("c", "6"),
                case("d", "4"), case("e", "5"), case("f", "7", "2"),
                case("g", "3", origin="2")]
        data = module.prepare(rows, NAMES)
        groups = {row["patientSetting"]: row for row in data["observations"] if row["areaId"] == "MX-SON"}
        self.assertEqual(groups["outpatient"]["value"], 50)
        self.assertEqual(groups["outpatient"]["classified"], 2)
        self.assertEqual(groups["outpatient"]["suspected"], 1)
        self.assertEqual(groups["outpatient"]["invalid"], 1)
        self.assertEqual(groups["outpatient"]["unprocessed"], 1)
        self.assertEqual(groups["hospitalized"]["value"], 0)
        self.assertEqual(groups["pooled"]["classified"], 3)
        self.assertEqual(groups["pooled"]["confirmed"], 1)
        self.assertEqual(groups["pooled"]["value"], 33.33)
        self.assertEqual(data["defaultPeriodEnd"], "2026-12-05")
        missing = next(row for row in data["observations"] if row["areaId"] == "MX-BCN")
        self.assertIsNone(missing["value"])
        self.assertEqual(missing["status"], "no_classified_cases")

    def test_rejects_duplicates_and_unknown_codes(self):
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            module.prepare([case("a", "3"), case("a", "7")], NAMES)
        with self.assertRaisesRegex(ValueError, "classification"):
            module.prepare([case("a", "99")], NAMES)

    def test_snapshot_aggregate_matches_independent_audit(self):
        import json
        data = json.loads((module.ROOT / "src/data/surveillance/mexico-influenza.json").read_text())
        rows = [row for row in data["observations"] if row["periodEnd"] == "2026-12-05" and row["patientSetting"] == "pooled"]
        self.assertEqual(len(rows), 32)
        self.assertEqual(sum(row["confirmed"] for row in rows), 383)
        self.assertEqual(sum(row["classified"] for row in rows), 1874)
        self.assertEqual(sum(row["suspected"] for row in rows), 2481)
        self.assertFalse(any("ID_REGISTRO" in row for row in data["observations"]))


if __name__ == "__main__":
    unittest.main()
