import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { csvFormatRows } from "d3";
import { phacJurisdictions } from "../../../src/lib/surveillance/phacMeasles.js";
import { retrievePhacMeasles, filenames } from "../../retrieve/phac-measles.js";
import { readStagedPhacMeasles } from "../../prepare/read-staged-phac-measles.js";
const read = async (relative) =>
  JSON.parse(
    await fs.readFile(new URL(`../../../${relative}`, import.meta.url), "utf8"),
  );
export const pinned = await read("data/raw/phac/measles/provenance.json");
export const reviewedSchema = await read(
  "scripts/prepare/phac-measles-global-schema.json",
);
export const geometry = await read(
  "src/data/geography/north-america-regions.json",
);
export const [marker, geo, globals, weekly] = filenames;
const entries = Object.entries(phacJurisdictions);

// Entirely synthetic observations. Only reviewed structural field descriptions
// and geography are reused; tests never need the original ignored CSVs.
export function fixture({
  year = "2026",
  week = 50,
  start = "2026-12-13",
  end = "2026-12-19",
  update = "2026-12-22 15:00:00",
  cases = 3,
  variableSchema = reviewedSchema,
} = {}) {
  const values = {
    report_year: year,
    report_week: String(week),
    week_start: start,
    week_end: end,
    measles_annual_total: String(cases + 1),
    measles_annual_confirm: String(cases),
    measles_annual_probable: "1",
    measles_annual_int: "1",
    measles_annual_pt_count: "1",
    measles_new_can: "0",
    measles_new_int: "0",
    measles_new_total: "0",
    measles_new_confirm: "0",
    measles_new_probable: "0",
    measles_latest_week_onset: "1",
  };
  return {
    [marker]: update,
    [geo]: csvFormatRows([
      ["pruid", "pt_name", "num_new_cases", "num_cases", "last_onset_epi_week"],
      ...entries.map(([code, [name]]) => [
        code,
        name,
        "0",
        code === "48" ? String(cases) : "0",
        code === "48" ? "1" : "",
      ]),
      ["82", "International visitors", "0", "1", "1"],
    ]),
    [globals]: csvFormatRows([
      ["Full description", "Variable name", "Value", "Value_fr", "Comments"],
      ...Object.entries(variableSchema).map(
        ([key, [description, comments]]) => [
          description,
          key,
          values[key] ?? "",
          "",
          comments,
        ],
      ),
    ]),
    [weekly]: csvFormatRows([
      [
        "Epidemiological week of rash onset",
        ...entries.map(([code, [name]]) => `${code}: ${name}`),
        "01: Canada",
      ],
      ...[...Array.from({ length: 53 }, (_, i) => String(i + 1)), "TOTAL"].map(
        (label) => [
          label,
          ...entries.map(([code]) =>
            Number(label) > week
              ? ""
              : (label === "1" || label === "TOTAL") && code === "48"
                ? String(cases)
                : "0",
          ),
          label === "1" || label === "TOTAL" ? String(cases) : "0",
        ],
      ),
    ]),
  };
}
export async function setup(t, files = fixture()) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "staged-phac-test-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const retrieve = (next = files) =>
    retrievePhacMeasles({
      root,
      pinnedArtifacts: pinned.artifacts,
      fetcher: async (url) =>
        new Response(next[url.split("/").at(-1)], {
          headers: { "content-type": "text/csv" },
        }),
    });
  const check = await retrieve();
  const load = () => readStagedPhacMeasles({ root, pinned, reviewedSchema });
  return { root, check, retrieve, load };
}
