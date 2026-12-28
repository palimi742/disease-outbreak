import fs from "node:fs";
import { format } from "prettier";
import { createHash } from "node:crypto";
import { csvParse } from "d3";
import {
  cdcNationalDengue,
  cdcStateDengue,
  phacAnnualDengue,
  adaptNorthAmericaDengue,
} from "../../src/lib/surveillance/northAmericaDengue.js";
const read = (path) =>
  fs.readFileSync(new URL(`../../${path}`, import.meta.url));
const metadata = (provider) => {
  const meta = JSON.parse(read(`data/raw/${provider}/dengue/provenance.json`));
  for (const artifact of meta.artifacts) {
    if (
      createHash("sha256").update(read(artifact.path)).digest("hex") !==
      artifact.sha256
    )
      throw new Error(`Source checksum mismatch: ${artifact.path}`);
  }
  return meta;
};
const cdc = metadata("cdc"),
  phac = metadata("phac");
const cdcArtifact = cdc.artifacts.find(
  (row) => row.path.endsWith(".csv") && row.path.includes("jurisdictions"),
);
const phacArtifact = phac.artifacts.find((row) => row.path.endsWith(".html"));
const cdcRow = cdcNationalDengue(
  csvParse(read(cdcArtifact.path).toString()),
  csvParse(read("data/raw/cdc/dengue/summary-2026-12-17.csv").toString()),
  cdc,
);
const geography = JSON.parse(
  read("src/data/geography/north-america-regions.json"),
);
const stateNames = Object.fromEntries(
  geography.objects.regions.geometries
    .filter((area) => area.properties.adm0_a3 === "USA")
    .map((area) => [area.id.replace("US-", ""), area.properties.name]),
);
const stateRows = cdcStateDengue(
  csvParse(read(cdcArtifact.path).toString()),
  csvParse(read("data/raw/cdc/dengue/summary-2026-12-17.csv").toString()),
  cdc,
  stateNames,
);
const canadaRow = phacAnnualDengue(read(phacArtifact.path).toString());
const profiles = [
  {
    ...cdc,
    artifactReference: cdcArtifact.path,
    artifactHash: cdcArtifact.sha256,
    source: {
      id: "cdc-arbonet-dengue",
      publisher: "CDC",
      landingUrl: cdc.landingUrl,
      attribution:
        "Source: CDC ArboNET, 2026. Data supplied by reporting state and territorial health departments. Retrieved December 17, 2026.",
      termsUrl: "https://www.cdc.gov/other/agencymaterials.html",
    },
    definition:
      "Confirmed and probable human dengue cases reported to ArboNET among residents of the 50 states and DC, including locally acquired and travel-associated cases. Underreporting and delays apply; provisional counts can change. Residence is not the place of infection.",
    surveillanceSetting: "ArboNET passive human case surveillance",
    methodology:
      "Sum mutually exclusive jurisdiction rows with Travel status=All for the 50 states and DC. Exclude Puerto Rico, US Virgin Islands, American Samoa, Guam and Northern Mariana Islands. Reconcile every travel stratum with the official all-jurisdiction summary; do not add All to its components.",
    reuseNotice:
      "Source: CDC. The original data is available free on CDC's website. This app's aggregation excludes territories; source counts are unchanged. Use does not imply endorsement by CDC, HHS or the US Government.",
    termsLabel: "CDC use of agency materials",
  },
  {
    ...phac,
    artifactReference: phacArtifact.path,
    artifactHash: phacArtifact.sha256,
    sourceDataAsOf: null,
    source: {
      id: "phac-nml-dengue",
      publisher: "PHAC",
      landingUrl: phac.landingUrl,
      attribution:
        "Public Health Agency of Canada, BCCDC Public Health Laboratory, Alberta Precision Laboratories, Public Health Ontario Laboratory. Travel-related dengue, Zika and chikungunya in Canada, 2025: Update to results from a feasibility pilot study on laboratory-based surveillance. Can Commun Dis Rep 2026;52(9):377.",
      termsUrl: "https://creativecommons.org/licenses/by/4.0/",
      license: {
        id: "CC-BY-4.0",
        url: "https://creativecommons.org/licenses/by/4.0/",
      },
    },
    definition:
      "Laboratory-based travel-related dengue cases identified among persons tested at the National Microbiology Laboratory (NML), using the pilot working definition in footnote b. Includes PCR detection, qualifying seroconversion/PRNT changes, or specified IgM/IgG evidence. Canada has no national case definition for this pilot measure. Results underestimate total Canadian disease burden.",
    surveillanceSetting: "Retro 3 feasibility pilot; NML testing only",
    methodology:
      "Table 1's 2025 value is retained unchanged. NML performs confirmatory serology for all provinces and territories, but molecular testing excludes routine testing in BC, Alberta, Ontario and Quebec. High-volume temporary referrals were excluded. Year uses the earliest available collection, receipt or symptom onset date. No provincial counts are supplied.",
    reuseNotice:
      "CC BY 4.0. Table 1's dengue value is reproduced unchanged; calendar bounds and map presentation were added. PHAC and the contributing laboratories do not endorse this app. This historical NML-only count is not a complete national total.",
    termsLabel: "CC BY 4.0",
  },
];
const bundles = [
  adaptNorthAmericaDengue(cdcRow, profiles[0], stateRows),
  adaptNorthAmericaDengue(canadaRow, profiles[1]),
];
// Both sources must validate before replacing the serving artifact.
const output = new URL(
  "../../src/data/surveillance/north-america-dengue.json",
  import.meta.url,
);
fs.writeFileSync(
  `${output.pathname}.tmp`,
  await format(JSON.stringify(bundles), { parser: "json" }),
);
fs.renameSync(`${output.pathname}.tmp`, output);
console.log(
  `Prepared USA=${cdcRow.value} (2026 YTD), CAN=${canadaRow.value} (2025 NML only)`,
);
