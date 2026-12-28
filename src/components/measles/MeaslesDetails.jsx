import { formatDate, formatDateRange } from "../../lib/formatDate.js";
import { formatValue } from "../../lib/surveillance/catalog.js";

export default function MeaslesDetails({
  data,
  observation,
  selectedArea,
  isSubdivision,
  isRegional,
  regionalCountry,
  sourceId,
  unmappedNewYorkDetails = [],
}) {
  const profile =
    data.sourceProfiles[sourceId ?? Object.keys(data.sourceProfiles)[0]];
  if (isRegional && regionalCountry === "CAN") {
    const coverage = data.regionalCoverage;
    return (
      <section>
        <h3>PHAC Canadian measles surveillance — year-to-date</h3>
        {data.localOnly && (
          <p>
            Private local preview — not a published regional dataset in Outbreak
            Tracker.
          </p>
        )}
        <p>{data.metric.definition}</p>
        <p>
          Epidemiological year:{" "}
          {formatDateRange(coverage.period.start, coverage.period.end)} (weeks
          1–49). Not comparable to WHO monthly or CDC confirmed US-resident
          totals.
        </p>
        <p>
          {coverage.mappedReports} mapped province and territory reports,
          including {coverage.mappedZeros} source-reported zeros. Separately
          recorded international visitors are not mapped.
        </p>
        {observation ? (
          <>
            <h4>{observation.locationName} — regional observation</h4>
            <p>
              {formatValue(observation.value, data.metric)} —{" "}
              {formatDateRange(
                observation.period.start,
                observation.period.end,
              )}
              .
            </p>
            {observation.value === 0 && (
              <p>A literal source zero is not evidence of no transmission.</p>
            )}
            {observation.areaId === "CA-QC" && (
              <p>Quebec includes some temporarily residing individuals.</p>
            )}
            <p>
              Source record: {observation.provenance.sourceRecordLocator}.
              Original reported total is unchanged.
            </p>
          </>
        ) : (
          <p>
            {selectedArea
              ? "No usable regional report; this is not zero."
              : "Select a Canadian province or territory to inspect its reported value."}
          </p>
        )}
        <SourceDetails profile={profile} phac />
        <p>
          Reported counts are not incidence or individual risk; provisional
          reports may be revised. This snapshot is not refreshed automatically.
        </p>
      </section>
    );
  }
  if (isRegional) {
    const coverage = data.regionalCoverage;
    return (
      <section>
        <h3>CDC US measles surveillance — year-to-date</h3>
        {data.localOnly && (
          <p>
            Private local preview — not a published regional dataset in Outbreak
            Tracker.
          </p>
        )}
        <p>{data.metric.definition}</p>
        <p>
          2026 epidemiological year beginning{" "}
          {formatDate(coverage.period.start)}; reports notified through{" "}
          {formatDate(coverage.period.end)}. This is not the WHO monthly count,
          and onset reporting may be incomplete.
        </p>
        <p>
          {coverage.mappedReports} mapped jurisdiction reports, including{" "}
          {coverage.mappedZeros} source-reported zeros. Two New York
          jurisdictions are retained separately without full-state map coverage.
        </p>
        {observation ? (
          <>
            <h4>{observation.locationName} — jurisdiction observation</h4>
            <p>
              {formatValue(observation.value, data.metric)} — 2026 year-to-date
              through {formatDate(observation.period.end)}.
            </p>
            {observation.value === 0 && (
              <p>A literal source zero is not evidence of no transmission.</p>
            )}
            <p>
              Source record: {observation.provenance.sourceRecordLocator}.
              Original reported total is unchanged.
            </p>
          </>
        ) : selectedArea?.id === "US-NY" ? (
          <>
            <h4>New York — no full-state observation</h4>
            <p>
              CDC reports two separate jurisdictions. Neither value is assigned
              to the full state, and no combined count is calculated.
            </p>
            {unmappedNewYorkDetails.map((row) => (
              <p key={row.id}>
                {row.locationName}: {formatValue(row.value, data.metric)}.
                Source record: {row.provenance.sourceRecordLocator}.
              </p>
            ))}
          </>
        ) : selectedArea ? (
          <p>No usable jurisdiction report; this is not zero.</p>
        ) : (
          <p>
            Select a US jurisdiction to inspect its reported value and source.
          </p>
        )}
        <SourceDetails profile={profile} regional />
        <p>
          Reported counts are not incidence or a measure of individual risk.
          Preliminary reports may be revised; this snapshot is not refreshed
          automatically.
        </p>
      </section>
    );
  }
  return (
    <section>
      <h3>WHO monthly measles surveillance</h3>
      {data.localOnly && (
        <p>
          Private local preview — not a published dataset in Outbreak Tracker.
        </p>
      )}
      <p>{data.metric.definition}</p>
      {data.period && (
        <p>
          Selected onset month:{" "}
          {formatDateRange(data.period.start, data.period.end)}. National
          reports use this same month.
        </p>
      )}
      <p>
        {data.coverage.mappedReports} mapped country reports, including{" "}
        {data.coverage.mappedZeros} source-reported zeros. Gray areas have no
        usable observation. No historical counts are substituted, and no
        subnational counts are estimated.
      </p>
      {observation ? (
        <>
          <h4>{observation.countryName} — national observation</h4>
          <p>
            {formatValue(observation.value, data.metric)} —{" "}
            {formatDateRange(observation.period.start, observation.period.end)}.
          </p>
          {observation.status !== "reported" && (
            <p>No usable count was supplied; this is not zero.</p>
          )}
          {observation.value === 0 && (
            <p>
              A literal source zero is not evidence of no transmission. Formal
              zero reporting and completeness are unknown.
            </p>
          )}
          <p>
            Source record: {observation.provenance.sourceRecordLocator}.
            Original reported total is unchanged.
          </p>
        </>
      ) : (
        <p>
          {isSubdivision
            ? "Subnational coverage is not connected. Search for the country for available national data."
            : selectedArea
              ? "No observation for this country in the selected month."
              : "Select a country to inspect its reported value and source."}
        </p>
      )}
      <SourceDetails profile={profile} />
      <p>
        Reported counts are not incidence or a measure of individual risk. They
        may be revised; this snapshot is not refreshed automatically.
      </p>
    </section>
  );
}

function SourceDetails({ profile, regional = false, phac = false }) {
  return (
    <>
      <h4>Source and reporting dates</h4>
      {profile && (
        <>
          <p>
            <a
              href={profile.source.landingUrl}
              target="_blank"
              rel="noreferrer"
            >
              {profile.source.publisher} —{" "}
              {phac
                ? "Measles and rubella weekly monitoring report"
                : regional
                  ? "Measles Cases and Outbreaks"
                  : "provisional measles and rubella data"}
            </a>
          </p>
          <p>{profile.source.attribution}</p>
          <dl>
            <dt>Source data as of</dt>
            <dd>{formatDate(profile.sourceDataAsOf)}</dd>
            {phac && profile.sourceUpdate && (
              <>
                <dt>Source update (timezone unspecified)</dt>
                <dd>{profile.sourceUpdate}</dd>
              </>
            )}
            <dt>Snapshot downloaded</dt>
            <dd>{formatDate(profile.retrievedOn)}</dd>
          </dl>
          <p>{profile.periodEvidence?.revision}</p>
          <p>{profile.reuseReview?.disclaimer}</p>
          <p>
            <a href={profile.source.termsUrl} target="_blank" rel="noreferrer">
              {phac
                ? "Canada.ca terms and conditions"
                : regional
                  ? "CDC use of agency materials"
                  : "WHO data terms"}
            </a>
          </p>
        </>
      )}
    </>
  );
}
