"""Read the pinned WHO workbook without writing it, evaluating formulas or following links."""
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def read(path):
    with zipfile.ZipFile(path) as workbook:
        strings = [
            "".join(node.itertext())
            for node in ET.fromstring(workbook.read("xl/sharedStrings.xml"))
        ]
        # The pinned original's WEB sheet is sheet2; verify that relationship.
        book = ET.fromstring(workbook.read("xl/workbook.xml"))
        relationships = ET.fromstring(workbook.read("xl/_rels/workbook.xml.rels"))
        targets = {r.attrib["Id"]: r.attrib["Target"] for r in relationships}
        sheets = book.find(NS + "sheets")
        web = next(s for s in sheets if s.attrib["name"] == "WEB")
        rid = web.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
        if targets[rid] != "worksheets/sheet2.xml":
            raise ValueError("Unexpected WHO WEB sheet relationship")
        sheet = ET.fromstring(workbook.read("xl/worksheets/sheet2.xml"))
        rows = []
        for row in sheet.find(NS + "sheetData"):
            number = int(row.attrib["r"])
            values = [None] * 15
            seen = set()
            for cell in row:
                if cell.find(NS + "f") is not None:
                    raise ValueError(f"Unexpected formula in WEB row {number}")
                value = cell.findtext(NS + "v")
                if value is None:
                    if cell.attrib.get("t") == "inlineStr":
                        raise ValueError("Unexpected inline string")
                    continue
                match = re.fullmatch(r"([A-O])([0-9]+)", cell.attrib["r"])
                if not match or int(match[2]) != number or match[1] in seen:
                    raise ValueError(f"Unexpected populated cell {cell.attrib['r']}")
                seen.add(match[1])
                kind = cell.attrib.get("t", "n")
                if kind == "s":
                    value = strings[int(value)]
                elif kind != "n":
                    raise ValueError(f"Unexpected WHO cell type {kind}")
                values[ord(match[1]) - ord("A")] = value
            rows.append({"rowNumber": number, "cells": values})
        if not rows or rows[0]["rowNumber"] != 1:
            raise ValueError("Missing WHO WEB header")
        return {"headers": rows[0]["cells"], "rows": rows[1:]}


if __name__ == "__main__":
    print(json.dumps(read(sys.argv[1]), ensure_ascii=False, separators=(",", ":")))
