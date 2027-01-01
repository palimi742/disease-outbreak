import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { regions } from "../../src/lib/globeAreas.js";

const valid = new Set(regions.map((area) => area.id));
function check(rows, prefix, size, total) {
  const entries = Object.entries(rows);
  if (
    entries.length !== size ||
    entries.some(
      ([id, value]) =>
        !valid.has(id) ||
        !id.startsWith(prefix) ||
        !Number.isSafeInteger(value) ||
        value <= 0,
    ) ||
    entries.reduce((sum, [, value]) => sum + value, 0) !== total
  )
    throw new Error("Regional extract failed reconciliation");
}

// These supplements only exist in the loopback preview.
export function addRegionalPreview(files) {
  function add(id, rows, end, publisher, landingUrl, definition, metricId) {
    const map = files[id + ".json"];
    const details = files[id + "-details.json"];
    if (!map.localOnly || !details.localOnly)
      throw new Error("Expected private preview");
    for (const [code, value] of Object.entries(rows)) {
      if (Object.hasOwn(details.observations, code))
        throw new Error("Duplicate preview location");
      const row = {
        detailId: code,
        ...(metricId ? { metricId } : {}),
        value,
        status: "reported",
        period: { start: "2026-01-01", end },
        definition,
      };
      map.observations.push([code, row]);
      details.observations[code] = {
        ...row,
        source: { publisher, landingUrl },
      };
    }
  }
  const bytes = readFileSync(
    new URL(
      "../../data/raw/national/downloads/2026-12-29-west-nile.json",
      import.meta.url,
    ),
  );
  if (
    createHash("sha256").update(bytes).digest("hex") !==
    "724d6fb9669790f21f59cfd43b21d9c29d8594d8e36e4ad26b134416ebaba7cc"
  )
    throw new Error("Unreviewed West Nile extract");
  const { "CA-QC": qc, "CA-MB": mb, ...states } = JSON.parse(bytes);
  check(states, "US-", 47, 2028);
  check({ "CA-QC": qc, "CA-MB": mb }, "CA-", 2, 73);
  add(
    "west_nile",
    { USA: 2028, ...states },
    "2026-12-15",
    "CDC ArboNET",
    "https://www.cdc.gov/west-nile-virus/data-maps/current-year-data.html",
    "Preliminary human West Nile disease cases by residence, including neuroinvasive and non-neuroinvasive disease.",
  );
  add(
    "west_nile",
    { "CA-QC": qc },
    "2026-12-12",
    "Gouvernement du Québec",
    "https://www.quebec.ca/sante/problemes-de-sante/a-z/virus-du-nil-occidental-vno/professionnels/surveillance",
    "Confirmed and probable human West Nile cases reported in Quebec by residence.",
  );
  add(
    "west_nile",
    { "CA-MB": mb },
    "2026-10-22",
    "Manitoba Health",
    "https://www.gov.mb.ca/health/wnv/stats.html",
    "Total human West Nile cases reported by Manitoba.",
  );
  files["west_nile.json"].period = null;
  files["west_nile.json"].regionalNote =
    "Zoom in for US states, DC, Manitoba and Quebec. Reporting dates and case definitions vary.";
  const mexico = JSON.parse(
    execFileSync("python3", [
      fileURLToPath(new URL("./mexico-respiratory.py", import.meta.url)),
    ]),
  );
  for (const [id, [size, total]] of Object.entries({
    rhinovirus: [32, 2996],
    rsv: [32, 3748],
    adenovirus: [31, 449],
    bocavirus: [28, 268],
    human_coronavirus: [31, 581],
    metapneumovirus: [30, 600],
    parainfluenza: [32, 852],
  })) {
    check(mexico[id], "MX-", size, total);
    add(
      id,
      mexico[id],
      "2026-12-13",
      "Secretaría de Salud, DGE",
      "https://www.gob.mx/salud/documentos/datos-abiertos-152127?idiom=es",
      "Cumulative PCR detections by state of residence and symptom onset. All settings combined. Each record counts once per virus group, including coinfections. " +
        (id === "human_coronavirus"
          ? "Includes 229E, OC43, NL63 and HKU1 only. "
          : "") +
        (id === "rhinovirus"
          ? "Combined rhinovirus/enterovirus only. The viruses cannot be separated."
          : id === "rsv"
            ? "RSV, RSV A and RSV B combined. No RSV-specific testing denominator is available."
            : "These totals cannot be compared directly with weekly WHO counts."),
      id === "rsv"
        ? "rsv_cumulative_detections"
        : id === "rhinovirus"
          ? "rv_ev_cumulative_detections"
          : undefined,
    );
    files[id + ".json"].regionalNote =
      "Zoom in for cumulative Mexican state detections through Dec 13, 2026. National counts are weekly and reporting weeks vary.";
  }
}
