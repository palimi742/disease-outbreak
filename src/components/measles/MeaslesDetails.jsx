import { formatDate, formatDateRange } from "../../lib/formatDate.js";
import { formatValue } from "../../lib/surveillance/catalog.js";

export default function MeaslesDetails({
  data,
  observation,
  selectedArea,
  isSubdivision,
}) {
  const profile = Object.values(data.sourceProfiles)[0];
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
          {formatDateRange(data.period.start, data.period.end)}. All displayed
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
      <h4>Source and reporting dates</h4>
      {profile && (
        <>
          <p>
            <a
              href={profile.source.landingUrl}
              target="_blank"
              rel="noreferrer"
            >
              {profile.source.publisher} — provisional measles and rubella data
            </a>
          </p>
          <p>{profile.source.attribution}</p>
          <dl>
            <dt>Source data as of</dt>
            <dd>{formatDate(profile.sourceDataAsOf)}</dd>
            <dt>Snapshot downloaded</dt>
            <dd>{formatDate(profile.retrievedOn)}</dd>
          </dl>
          <p>{profile.periodEvidence?.revision}</p>
          <p>{profile.reuseReview?.disclaimer}</p>
          <p>
            <a href={profile.source.termsUrl} target="_blank" rel="noreferrer">
              WHO data terms
            </a>
          </p>
        </>
      )}
      <p>
        Reported counts are not incidence or a measure of individual risk. They
        may be revised; this snapshot is not refreshed automatically.
      </p>
    </section>
  );
}
