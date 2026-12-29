import { appendFile } from "node:fs/promises";
import process from "node:process";

// Use calendar days because PHAC does not specify a time zone for the marker.
function markerAgeDays(checkedAt, sourceUpdate) {
  return (
    (Date.parse(checkedAt.slice(0, 10)) -
      Date.parse(sourceUpdate.slice(0, 10))) /
    86400000
  );
}

export function markerReport(result, publishedCutoff) {
  const ageDays = markerAgeDays(result.checkedAt, result.sourceUpdate);
  const newer = result.status === "marker_newer_than_published";
  const regressed = result.status === "marker_older_than_published";
  const delayed = ageDays > 8;
  const severity = regressed
    ? "error"
    : newer || delayed
      ? "warning"
      : "notice";
  const action = regressed
    ? "Regressed marker. Stop and review the source."
    : newer
      ? "Newer marker. Retrieve and validate locally before accepting any update."
      : delayed
        ? "Possible reporting delay. Check the official report and holiday schedule."
        : "Marker matches. Observation bytes were not checked.";
  return {
    ...result,
    stage: "marker",
    publishedCutoff,
    sourceAgeDays: ageDays,
    delayed,
    severity,
    action,
    publishedAt: null,
    sourceDataAsOf: null,
  };
}

export function failureReport(stage, error) {
  const message = String(error?.message ?? "");
  // Only expose known transport codes, never arbitrary exception text.
  const http = message.match(/: HTTP ([1-5]\d{2})$/)?.[1];
  const network = message.match(
    /network, timeout or interrupted response \((UND_ERR_CONNECT_TIMEOUT|UND_ERR_SOCKET|ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|ENOTFOUND|ENETUNREACH|EHOSTUNREACH|timeout)\)$/,
  )?.[1];
  const diagnostic = http ? "HTTP " + http : (network ?? null);
  let status = "operation_failed";
  if (
    /baseline differs|anchor differs|same-marker|stale|regress|review required|Candidate ID|Stored candidate|different validated/i.test(
      message,
    )
  )
    status = "rejected";
  else if (/HTTP (401|403|429|3\d\d)/.test(message))
    status = "access_restricted";
  else if (
    /network, timeout|HTTP \d{3}/.test(message) ||
    ["ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND"].includes(error?.code)
  )
    status = "unavailable";
  else if (
    /invalid|malformed|unexpected|incomplete|oversized|mismatch|future|changed during retrieval|size limit|corrupt/i.test(
      message,
    )
  )
    status = "invalid";
  else if (/lock exists/.test(message)) status = "busy";
  const actions = {
    rejected: /baseline differs|anchor differs/.test(message)
      ? "Baseline differs. Run db:inspect:phac-ingestion and review before syncing."
      : "Review release identity, reporting year and cutoff before proceeding.",
    access_restricted: "Stop requests and review access restrictions.",
    unavailable: "Check connectivity and source availability before retrying.",
    busy: "Check for an active retrieval before inspecting the lock.",
    invalid:
      "Review source format, timestamps and validation evidence locally.",
    operation_failed:
      "Check local configuration, file access and database permissions.",
  };
  return {
    stage,
    status,
    diagnostic,
    severity: "error",
    checkedAt: new Date().toISOString(),
    publicationPerformed: false,
    action: actions[status],
  };
}

export function logOperation(stage, result, metadata = {}) {
  const record = {
    stage,
    status: result.status,
    recordedAt: new Date().toISOString(),
    checkedAt: result.checkedAt ?? null,
    sourceUpdate: metadata.sourceUpdate ?? result.sourceUpdate ?? null,
    sourceDataAsOf: metadata.sourceDataAsOf ?? result.sourceDataAsOf ?? null,
    id: result.id ?? null,
    sourceDigest: metadata.contentDigest ?? result.contentDigest ?? null,
    change: result.change ?? null,
    inserted: result.inserted ?? null,
    publicationPerformed: false,
    publishedAt: null,
  };
  console.log(JSON.stringify(record));
}

export async function writeMarkerSummary(
  report,
  destination = process.env.GITHUB_STEP_SUMMARY,
) {
  if (!destination) return;
  const lines = [
    "## PHAC regional Measles publication marker",
    "",
    report.action,
    "",
    "| Field | Value |",
    "| --- | --- |",
    "| Result | " + report.status + " |",
    ...(report.diagnostic
      ? ["| Request diagnostic | " + report.diagnostic + " |"]
      : []),
    "| Checked (UTC) | " + report.checkedAt + " |",
    "| Official update (zone unspecified) | " +
      (report.sourceUpdate ?? "Unavailable") +
      " |",
    "| Published source update | " +
      (report.publishedSourceUpdate ?? "Unknown") +
      " |",
    "| Published YTD cutoff | " + (report.publishedCutoff ?? "Unknown") + " |",
    "| Marker age in calendar days | " +
      (report.sourceAgeDays ?? "Unknown") +
      " |",
    "",
    "Metadata only. Current observation cutoff is unverified. No publication performed.",
    "",
  ];
  if (report.delayed)
    lines.push(
      "Possible reporting delay. The marker is more than eight calendar days old.",
    );
  await appendFile(destination, lines.join("\n") + "\n");
  console.log(
    "::" + report.severity + " title=PHAC source check::" + report.action,
  );
}

// Only operational metadata, never candidate rows or raw source bytes.
export async function writeIngestionSummary(
  result,
  metadata,
  destination = process.env.GITHUB_STEP_SUMMARY,
) {
  if (!destination) return;
  // Hosted ingestion starts from fresh temporary staging on every dispatch,
  // so this is the current retrieval, not the accepted archive's original time.
  const ageDays = markerAgeDays(metadata.retrievedAt, metadata.sourceUpdate);
  const delayed = ageDays > 8;
  const lines = [
    "## PHAC private development ingestion",
    "",
    "| Field | Value |",
    "| --- | --- |",
    "| Result | " + result.status + " |",
    "| Retrieved (UTC) | " + metadata.retrievedAt + " |",
    "| Official update (zone unspecified) | " + metadata.sourceUpdate + " |",
    "| Marker age in calendar days | " + ageDays + " |",
    "| Possible reporting delay | " + delayed + " |",
    "| Source YTD cutoff | " + metadata.sourceDataAsOf + " |",
    "| Source digest | " + metadata.contentDigest + " |",
    "| Accepted archive ID | " + result.id + " |",
    "| Inserted observation revisions | " + result.inserted + " |",
    "| Snapshot resources validated | " + result.snapshots + " |",
    "| Public publication performed | false |",
    "",
    "Neon development private archive only. No public snapshot or production change.",
    "",
  ];
  if (delayed) {
    const warning =
      "Possible reporting delay. The marker is more than eight calendar days old.";
    lines.push(warning, "");
    console.log(
      "::warning title=PHAC private development ingestion::" + warning,
    );
  }
  await appendFile(destination, lines.join("\n"));
}
