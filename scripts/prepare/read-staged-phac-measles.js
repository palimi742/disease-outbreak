import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { canonical } from "../../src/lib/surveillance/contracts.js";
import {
  filenames,
  phacSourceBase,
  phacArtifactDigest,
  phacArtifactLimit,
  inspectPhacFiles,
} from "../retrieve/phac-measles.js";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const equal = (a, b) => canonical(a) === canonical(b);
const check = (condition, message) => {
  if (!condition) throw new Error(`Invalid staged PHAC release: ${message}`);
};
const isDigest = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const isTimestamp = (value) =>
  typeof value === "string" &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;
const fields = [
  "sourceUpdate",
  "reportYear",
  "reportWeek",
  "weekStart",
  "sourceDataAsOf",
];

const read = async (file) => JSON.parse(await fs.readFile(file, "utf8"));

export async function readStagedPhacMeasles({ root, pinned, reviewedSchema }) {
  // Only the latest successful retrieval can be considered; this is not the
  // latest accepted/published release pointer.
  const latest = await read(path.join(root, "latest-check.json"));
  check(
    latest.schemaVersion === 1 &&
      isDigest(latest.contentDigest) &&
      ["new", "changed", "unchanged"].includes(latest.status) &&
      isTimestamp(latest.checkedAt),
    "latest-check metadata",
  );
  const directory = path.join(root, latest.contentDigest);
  const manifest = await read(path.join(directory, "manifest.json"));
  check(
    manifest.schemaVersion === 1 &&
      manifest.datasetId === pinned.datasetId &&
      manifest.status === "staged_unvalidated" &&
      manifest.localOnly === true &&
      manifest.contentDigest === latest.contentDigest &&
      isTimestamp(manifest.retrievedAt) &&
      manifest.retrievedAt <= latest.checkedAt &&
      fields.every((field) => manifest[field] === latest[field]) &&
      equal(manifest.source, {
        publisher: pinned.source.publisher,
        title: "Measles and rubella weekly monitoring report",
        landingUrl: pinned.source.landingUrl,
        termsUrl: pinned.source.termsUrl,
        reuseReview:
          "Existing noncommercial selected-count review; no new publication authorized",
      }) &&
      equal(
        Object.keys(manifest.artifacts ?? {}).sort(),
        [...filenames].sort(),
      ),
    "manifest/check mismatch or changed source/reuse scope",
  );
  const files = {};
  // Order the geographic file first for the source record locator.
  const artifacts = [];
  for (const name of filenames) {
    const artifact = manifest.artifacts[name];
    const file = path.join(directory, name);
    const stat = await fs.lstat(file);
    check(
      equal(Object.keys(artifact ?? {}).sort(), ["bytes", "sha256", "url"]) &&
        stat.isFile() &&
        stat.size > 0 &&
        stat.size <= phacArtifactLimit(name) &&
        stat.size === artifact.bytes &&
        artifact.url === phacSourceBase + name &&
        isDigest(artifact.sha256),
      `invalid artifact size, type or URL: ${name}`,
    );
    const bytes = await fs.readFile(file);
    check(
      bytes.length === stat.size && sha256(bytes) === artifact.sha256,
      `artifact hash mismatch: ${name}`,
    );
    files[name] = bytes;
    artifacts.push({
      path: `data/raw/phac/measles/downloads/staged/${latest.contentDigest}/${name}`,
      url: artifact.url,
      bytes: artifact.bytes,
      sha256: artifact.sha256,
    });
  }
  check(
    phacArtifactDigest(manifest.artifacts) === latest.contentDigest,
    "artifact-set digest mismatch",
  );
  const { metadata: observed, raw } = inspectPhacFiles(files);
  check(
    fields.every((field) => observed[field] === manifest[field]),
    "release metadata differs from source bytes",
  );
  check(
    equal(
      Object.fromEntries(
        raw.globals.map((row) => [
          row["Variable name"],
          [row["Full description"], row.Comments],
        ]),
      ),
      reviewedSchema,
    ),
    "global variable schema/description changed; manual review required",
  );
  check(
    observed.reportYear === pinned.year,
    "reporting year rollover requires review",
  );
  check(
    observed.sourceDataAsOf >= pinned.sourceDataAsOf &&
      observed.sourceUpdate >= pinned.sourceUpdate &&
      observed.sourceUpdate.slice(0, 10) <= manifest.retrievedAt.slice(0, 10),
    "stale or future source release",
  );
  const pinnedHashes = new Map(pinned.artifacts.map((a) => [a.url, a.sha256]));
  const matchesPinnedRelease = artifacts.every(
    (a) => a.sha256 === pinnedHashes.get(a.url),
  );
  check(
    latest.matchesPinnedRelease === matchesPinnedRelease,
    "pinned release check mismatch",
  );
  check(
    matchesPinnedRelease || observed.sourceUpdate > pinned.sourceUpdate,
    "changed bytes without newer release marker require review",
  );
  const source = {
    ...pinned.source,
    attribution: `Source: Public Health Agency of Canada, Measles and rubella weekly monitoring report, epidemiological week ${observed.reportWeek} of ${observed.reportYear}; updated ${observed.sourceUpdate} (timezone unspecified), retrieved ${manifest.retrievedAt.slice(0, 10)} UTC.`,
  };
  const metadata = {
    schemaVersion: 1,
    datasetId: manifest.datasetId,
    contentDigest: manifest.contentDigest,
    retrievedAt: manifest.retrievedAt,
    retrievedOn: manifest.retrievedAt.slice(0, 10),
    year: observed.reportYear,
    reportWeek: observed.reportWeek,
    weekStart: observed.weekStart,
    sourceDataAsOf: observed.sourceDataAsOf,
    sourceUpdate: observed.sourceUpdate,
    artifacts: [
      artifacts.find((a) => a.url.endsWith("/geographic_distribution.csv")),
      ...artifacts.filter(
        (a) => !a.url.endsWith("/geographic_distribution.csv"),
      ),
    ],
    source,
    reuseReview: {
      status: "local_preparation_only",
      publicRedistributionCleared: false,
      basis:
        "Existing PHAC noncommercial review; staged counts only. Updated source terms and definitions require separate review before publication.",
    },
    periodEvidence: {
      dateBasis: pinned.periodEvidence.dateBasis,
      calendar: `PHAC epidemiological weeks 1–${observed.reportWeek}, January 4–${observed.sourceDataAsOf}, ${observed.reportYear}; update ${observed.sourceUpdate}, timezone unspecified.`,
      revision: pinned.periodEvidence.revision,
    },
  };
  return { metadata, raw, matchesPinnedRelease, files };
}
