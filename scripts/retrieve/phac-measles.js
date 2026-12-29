import { Buffer } from "node:buffer";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { csvParseRows } from "d3";
import { phacJurisdictions } from "../../src/lib/surveillance/phacMeasles.js";

export const phacSourceBase =
  "https://health-infobase.canada.ca/src/data/measles-rubella/";
const base = phacSourceBase;
const marker = "updateDate.csv";
export const filenames = [
  marker,
  "geographic_distribution.csv",
  "global_variables.csv",
  "figure2A-EpiCurvePT.csv",
];
export const phacArtifactLimit = (name) =>
  name === marker ? 1024 : 256 * 1024;
const mimeTypes = new Set([
  "text/csv",
  "text/plain",
  "application/csv",
  "application/octet-stream",
  "application/vnd.ms-excel",
]);
const requiredVariables = [
  "report_year",
  "report_week",
  "week_start",
  "week_end",
  "measles_annual_total",
  "measles_annual_confirm",
  "measles_annual_probable",
  "measles_annual_int",
  "measles_annual_pt_count",
  "measles_new_can",
  "measles_new_int",
  "measles_new_total",
  "measles_new_confirm",
  "measles_new_probable",
  "measles_latest_week_onset",
];
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const phacArtifactDigest = (artifacts) =>
  sha256(
    JSON.stringify(filenames.map((name) => [name, artifacts[name].sha256])),
  );

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

class RetrievalError extends Error {
  constructor(message, retryable = false) {
    super(message);
    this.retryable = retryable;
  }
}

async function download(name, fetcher, sleep) {
  requireCondition(filenames.includes(name), "Unapproved PHAC source path");
  const url = base + name;
  const limit = phacArtifactLimit(name);
  for (let attempt = 0; attempt < 2; attempt++) {
    let response;
    try {
      response = await fetcher(url, {
        redirect: "manual",
        credentials: "omit",
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
        headers: { Accept: "text/csv,text/plain,application/octet-stream" },
      });
      // Deliberately reject all redirects rather than following an unreviewed URL.
      if (response.status !== 200) {
        const temporary =
          (response.status === 408 || response.status >= 500) &&
          !response.headers.has("retry-after");
        throw new RetrievalError(`${name}: HTTP ${response.status}`, temporary);
      }
      const type = response.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase();
      if (!mimeTypes.has(type))
        throw new RetrievalError(`${name}: unexpected content type`);
      const length = response.headers.get("content-length");
      if (length !== null && (!/^\d+$/.test(length) || Number(length) > limit))
        throw new RetrievalError(
          `${name}: invalid or oversized content length`,
        );
      if (!response.body)
        throw new RetrievalError(`${name}: missing response body`);
      const reader = response.body.getReader();
      const chunks = [];
      let size = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > limit)
            throw new RetrievalError(`${name}: response exceeds size limit`);
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
      if (!size) throw new RetrievalError(`${name}: empty response`);
      if (
        length !== null &&
        !response.headers.has("content-encoding") &&
        size !== Number(length)
      )
        throw new RetrievalError(`${name}: incomplete response body`);
      return Buffer.concat(chunks, size);
    } catch (error) {
      if (response?.body && !response.body.locked)
        await response.body.cancel().catch(() => {});
      const code = error.cause?.code ?? error.code;
      const detail =
        typeof code === "string" && /^[A-Z0-9_]{1,40}$/.test(code)
          ? ` (${code})`
          : error.name === "TimeoutError" || error.name === "AbortError"
            ? " (timeout)"
            : "";
      const failure =
        error instanceof RetrievalError
          ? error
          : new RetrievalError(
              `${name}: network, timeout or interrupted response${detail}`,
              true,
            );
      if (!failure.retryable || attempt === 1) throw failure;
      await sleep(1000);
    }
  }
}

function decode(bytes, name) {
  // Decode strictly while preserving the bytes for hashing and storage.
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  requireCondition(
    !text.includes("\0") && !/^\s*</.test(text),
    `${name}: invalid CSV content`,
  );
  return text;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return false;
  const date = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function updateMarker(bytes) {
  const value = decode(bytes, marker).trim();
  requireCondition(
    /^\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(value) &&
      validDate(value.slice(0, 10)),
    "Invalid PHAC update marker",
  );
  return value;
}

// Hosted runners may check publication metadata only. A matching marker is
// not proof of identical observation bytes or of a valid private release.
export async function checkPhacUpdateMarker({
  pinnedSourceUpdate,
  fetcher = fetch,
  sleep = delay,
  now = () => new Date(),
}) {
  requireCondition(
    typeof pinnedSourceUpdate === "string" &&
      updateMarker(Buffer.from(pinnedSourceUpdate)) === pinnedSourceUpdate,
    "Invalid pinned PHAC publication marker",
  );
  const sourceUpdate = updateMarker(await download(marker, fetcher, sleep));
  const checkedAt = now().toISOString();
  requireCondition(
    sourceUpdate.slice(0, 10) <= checkedAt.slice(0, 10),
    "PHAC publication marker is in the future",
  );
  const status =
    sourceUpdate === pinnedSourceUpdate
      ? "marker_matches_published"
      : sourceUpdate > pinnedSourceUpdate
        ? "marker_newer_than_published"
        : "marker_older_than_published";
  return {
    scope: "publication_marker_only",
    checkedAt,
    sourceUpdate,
    publishedSourceUpdate: pinnedSourceUpdate,
    status,
    datasetValidated: false,
    publicationPerformed: false,
  };
}

// d3 is intentionally permissive about quotes; reject unfinished or malformed
// quoted fields before using its CSV parser on an untrusted response.
function checkCsvQuotes(text, name) {
  let state = "start";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (state === "quoted") {
      if (c === '"') {
        if (text[i + 1] === '"') i++;
        else state = "closed";
      }
    } else if (c === "," || c === "\r" || c === "\n") {
      state = "start";
    } else if (state === "start" && c === '"') {
      state = "quoted";
    } else {
      requireCondition(
        state !== "closed" && c !== '"',
        `${name}: malformed CSV quotes`,
      );
      state = "unquoted";
    }
  }
  requireCondition(state !== "quoted", `${name}: unfinished CSV quotes`);
}

function readRows(bytes, name, columns) {
  const text = decode(bytes, name);
  checkCsvQuotes(text, name);
  const [header, ...rows] = csvParseRows(text);
  requireCondition(
    header?.length === columns.length &&
      new Set(header).size === columns.length &&
      columns.every((column) => header.includes(column)) &&
      rows.length > 0 &&
      rows.every((row) => row.length === header.length),
    `${name}: incomplete or unexpected CSV structure`,
  );
  return rows.map((row) =>
    Object.fromEntries(header.map((column, i) => [column, row[i]])),
  );
}

function uniqueKeys(rows, key, required, name, exact = true) {
  const keys = new Set(rows.map((row) => row[key]));
  requireCondition(
    keys.size === rows.length &&
      !keys.has("") &&
      (!exact || keys.size === required.length) &&
      required.every((value) => keys.has(value)),
    `${name}: incomplete or duplicate source keys`,
  );
}

// Acquisition-level envelope checks only. Period/calendar, count, definition,
// reuse and reconciliation acceptance remain separate gates in Phase 8.3.
export function inspectPhacFiles(files) {
  const sourceUpdate = updateMarker(files[marker]);
  const geo = readRows(files[filenames[1]], filenames[1], [
    "pruid",
    "pt_name",
    "num_new_cases",
    "num_cases",
    "last_onset_epi_week",
  ]);
  uniqueKeys(
    geo,
    "pruid",
    [...Object.keys(phacJurisdictions), "82"],
    filenames[1],
  );
  const globals = readRows(files[filenames[2]], filenames[2], [
    "Full description",
    "Variable name",
    "Value",
    "Value_fr",
    "Comments",
  ]);
  uniqueKeys(globals, "Variable name", requiredVariables, filenames[2], false);
  const values = new Map(
    globals.map((row) => [row["Variable name"], row.Value]),
  );
  const year = values.get("report_year");
  const week = values.get("report_week");
  const weekStart = values.get("week_start");
  const sourceDataAsOf = values.get("week_end");
  requireCondition(
    /^\d{4}$/.test(year) &&
      /^(?:[1-9]|[1-4]\d|5[0-3])$/.test(week) &&
      validDate(weekStart) &&
      validDate(sourceDataAsOf) &&
      weekStart <= sourceDataAsOf &&
      sourceDataAsOf <= sourceUpdate.slice(0, 10),
    "Invalid PHAC release metadata",
  );
  const weekKey = "Epidemiological week of rash onset";
  const weekly = readRows(files[filenames[3]], filenames[3], [
    weekKey,
    ...Object.entries(phacJurisdictions).map(
      ([code, [name]]) => `${code}: ${name}`,
    ),
    "01: Canada",
  ]);
  uniqueKeys(
    weekly,
    weekKey,
    [...Array.from({ length: 53 }, (_, i) => String(i + 1)), "TOTAL"],
    filenames[3],
  );
  return {
    metadata: {
      sourceUpdate,
      reportYear: Number(year),
      reportWeek: Number(week),
      weekStart,
      sourceDataAsOf,
    },
    raw: { geographic: geo, globals, updateDate: sourceUpdate, weekly },
  };
}

async function readOptional(file) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return null;
  }
}

async function verifyArchive(directory, artifacts, contentDigest) {
  const manifest = await readOptional(path.join(directory, "manifest.json"));
  requireCondition(
    manifest?.contentDigest === contentDigest && manifest?.localOnly === true,
    "Invalid existing staged manifest",
  );
  for (const name of filenames) {
    const bytes = await fs.readFile(path.join(directory, name));
    requireCondition(
      bytes.length === artifacts[name].bytes &&
        sha256(bytes) === artifacts[name].sha256 &&
        manifest.artifacts?.[name]?.sha256 === artifacts[name].sha256 &&
        manifest.artifacts[name].bytes === bytes.length &&
        manifest.artifacts[name].url === base + name,
      "Existing staged archive failed integrity check",
    );
  }
}

async function writeCheck(root, check) {
  const temp = path.join(root, `.check-${randomUUID()}.tmp`);
  try {
    await fs.writeFile(temp, JSON.stringify(check, null, 2) + "\n", {
      flag: "wx",
      mode: 0o600,
    });
    await fs.rename(temp, path.join(root, "latest-check.json"));
  } finally {
    await fs.rm(temp, { force: true });
  }
}

export async function retrievePhacMeasles({
  root,
  fetcher = fetch,
  sleep = delay,
  pinnedArtifacts = [],
}) {
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  // A local lock prevents two retrievals from replacing the same check record.
  const lock = path.join(root, ".retrieve-lock");
  try {
    await fs.mkdir(lock, { mode: 0o700 });
  } catch (error) {
    if (error.code === "EEXIST")
      throw new Error(
        "PHAC retrieval lock exists; another retrieval may be active",
        { cause: error },
      );
    throw error;
  }
  let temp;
  try {
    const previous = await readOptional(path.join(root, "latest-check.json"));
    if (previous)
      requireCondition(
        /^[a-f0-9]{64}$/.test(previous.contentDigest ?? ""),
        "Invalid previous PHAC check",
      );
    const files = {};
    for (const name of filenames) {
      files[name] = await download(name, fetcher, sleep);
      if (name === marker) updateMarker(files[name]);
    }
    const repeatedMarker = await download(marker, fetcher, sleep);
    requireCondition(
      files[marker].equals(repeatedMarker),
      "PHAC update marker changed during retrieval; retry later",
    );
    const { metadata } = inspectPhacFiles(files);
    const artifacts = Object.fromEntries(
      filenames.map((name) => [
        name,
        {
          url: base + name,
          bytes: files[name].length,
          sha256: sha256(files[name]),
        },
      ]),
    );
    const contentDigest = phacArtifactDigest(artifacts);
    const checkedAt = new Date().toISOString();
    const status = !previous
      ? "new"
      : previous.contentDigest === contentDigest
        ? "unchanged"
        : "changed";
    const pinned = new Map(
      pinnedArtifacts.map((item) => [item.url, item.sha256]),
    );
    const matchesPinnedRelease = pinned.size
      ? filenames.every(
          (name) => artifacts[name].sha256 === pinned.get(artifacts[name].url),
        )
      : null;
    const archive = path.join(root, contentDigest);
    const manifest = {
      schemaVersion: 1,
      datasetId: "phac-regional-measles",
      localOnly: true,
      status: "staged_unvalidated",
      contentDigest,
      retrievedAt: checkedAt,
      ...metadata,
      source: {
        publisher: "Public Health Agency of Canada",
        title: "Measles and rubella weekly monitoring report",
        landingUrl: "https://health-infobase.canada.ca/measles-rubella/",
        termsUrl: "https://www.canada.ca/en/transparency/terms.html",
        reuseReview:
          "Existing noncommercial selected-count review; no new publication authorized",
      },
      artifacts,
    };
    // Never replace an existing content-addressed archive.
    const existing = await fs.stat(archive).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (existing) {
      await verifyArchive(archive, artifacts, contentDigest);
    } else {
      requireCondition(
        status !== "unchanged",
        "Previous staged archive is missing",
      );
      temp = await fs.mkdtemp(path.join(root, ".stage-"));
      for (const name of filenames)
        await fs.writeFile(path.join(temp, name), files[name], {
          flag: "wx",
          mode: 0o600,
        });
      await fs.writeFile(
        path.join(temp, "manifest.json"),
        JSON.stringify(manifest, null, 2) + "\n",
        { flag: "wx", mode: 0o600 },
      );
      await fs.rename(temp, archive);
      temp = undefined;
    }
    const check = {
      schemaVersion: 1,
      status,
      checkedAt,
      contentDigest,
      previousDigest: previous?.contentDigest ?? null,
      matchesPinnedRelease,
      ...metadata,
    };
    await writeCheck(root, check);
    return check;
  } finally {
    if (temp) await fs.rm(temp, { recursive: true, force: true });
    await fs.rmdir(lock);
  }
}
