import { formatDate } from "../../lib/formatDate.js";
export default function GlobalDengueDetails({
  data,
  observation,
  selectedArea,
}) {
  const source = observation?.source;
  const profile = source ? data.sourceProfiles[source.id] : null;
  const name =
    observation?.sourceDetails.locationName ??
    observation?.sourceDetails.COUNTRY ??
    observation?.sourceDetails.countryName;
  return (
    <section>
      <h3>Worldwide dengue reports</h3>
      <p>{data.description}</p>
      <p>
        The map combines official WHO, PAHO and CDC reports for{" "}
        {data.coverage.reportingYear}. It currently has{" "}
        {data.coverage.reportedLocations} reported values:{" "}
        {data.coverage.weekly} weekly reports, {data.coverage.monthly} monthly
        reports and {data.coverage.yearToDate} year-to-date report. Countries
        without a usable report remain gray. US state observations are available
        for {data.coverage.reportedStates} states/DC; their counts are not added
        to country coverage.
      </p>
      <p>
        These are counts for each country's own reporting period, not a
        synchronized comparison of disease risk. A month covers more time than a
        week. The US year-to-date total sums mutually exclusive state/DC rows
        and excludes territories. Canada’s older NML-only laboratory study is
        excluded from this year’s map. Counts are not divided into different
        periods or converted into incidence.
      </p>
      {observation ? (
        <>
          <h4>
            {name} —{" "}
            {observation.observedLocationLevel === "subnational"
              ? observation.countryCode === "CAN"
                ? "province observation"
                : "state observation"
              : "national observation"}
          </h4>
          <p>
            {observation.status === "reported"
              ? `${observation.value.toLocaleString("en-US")} reported cases`
              : "No reported value"}{" "}
            for{" "}
            {observation.sourceDetails.reportLabel ??
              `this ${observation.period.granularity}`}
            : {formatDate(observation.period.start)} to{" "}
            {formatDate(observation.period.end)}.
          </p>
          {observation.sourceDetails.coverageNote && (
            <p>{observation.sourceDetails.coverageNote}</p>
          )}
          {observation.sourceDetails.breakdown && (
            <p>
              Locally acquired:{" "}
              {observation.sourceDetails.breakdown.locallyAcquired?.toLocaleString(
                "en-US",
              ) ?? "Not separately listed"}
              . Travel associated:{" "}
              {observation.sourceDetails.breakdown.travelAssociated?.toLocaleString(
                "en-US",
              ) ?? "Not separately listed"}
              .{" "}
              {observation.sourceDetails.breakdown.territories != null && (
                <>
                  Territories excluded from the US total:{" "}
                  {observation.sourceDetails.breakdown.territories.toLocaleString(
                    "en-US",
                  )}{" "}
                  cases. Territory reports remain separate.
                </>
              )}
            </p>
          )}
          {observation.sourceDetails.personsTested != null && (
            <p>
              Persons tested at NML:{" "}
              {observation.sourceDetails.personsTested.toLocaleString("en-US")}.
              This is a case count, not test positivity.
            </p>
          )}
          <p>
            Calendar: {observation.period.calendar}. Dates describe the
            reporting window; individual case onset and notification dates are
            not established.
          </p>
          {observation.fallbackReason && (
            <p>
              A newer stream has a missing result. The dated usable report shown
              here comes from the available reporting stream; the missing result
              is retained in source history.
            </p>
          )}
          <h4>Source for {name}</h4>
          <p>
            <a href={source.landingUrl} target="_blank" rel="noreferrer">
              {source.publisher} dengue source
            </a>
          </p>
          <p>{source.attribution}</p>
          <p>{profile.definition}</p>
          {(observation.sourceDetails.methodology ?? profile.methodology) && (
            <p>
              {observation.sourceDetails.methodology ?? profile.methodology}
            </p>
          )}
          <dl>
            {profile.publicationLabel && (
              <>
                <dt>Publication information</dt>
                <dd>{profile.publicationLabel}</dd>
              </>
            )}
            {profile.sourcePublishedAt && (
              <>
                <dt>Source publication/update</dt>
                <dd>{formatDate(profile.sourcePublishedAt.slice(0, 10))}</dd>
              </>
            )}
            {profile.sourceDataAsOf && (
              <>
                <dt>Source data reported as of</dt>
                <dd>{formatDate(profile.sourceDataAsOf)}</dd>
              </>
            )}
            <dt>Snapshot downloaded</dt>
            <dd>{formatDate(profile.retrievedOn)}</dd>
          </dl>
          {profile.reuseNotice ? (
            <p>
              {profile.reuseNotice}{" "}
              <a href={source.termsUrl} target="_blank" rel="noreferrer">
                {profile.termsLabel}
              </a>
            </p>
          ) : profile.adaptation ? (
            <>
              <p>{profile.adaptation.citation}</p>
              <p>
                Source: <a href={source.license.url}>CC BY-NC-SA 3.0 IGO</a>.
                Data adaptation:{" "}
                <a href={profile.adaptation.license.url}>CC BY-NC-SA 4.0</a>.
                Noncommercial reuse with attribution and share-alike conditions.
              </p>
              <p>{profile.adaptation.changes}</p>
              <p>
                {profile.adaptation.disclaimer}{" "}
                {profile.adaptation.officialEdition}
              </p>
            </>
          ) : (
            <p>
              <a href={source.termsUrl}>WHO data terms</a> permit public-health
              display with source and reporting-country attribution. Original
              numerical values are unchanged. WHO does not endorse this app.
            </p>
          )}
        </>
      ) : (
        <p>
          {selectedArea?.properties.adm0_a3 === "CAN"
            ? `No official ${data.coverage.reportingYear} province-level dengue case report was verified for ${selectedArea.properties.name}. Older reports are archived for a future timeline and are not substituted as current counts.`
            : "Select a country to see its reporting dates, case definition, source and license details."}
        </p>
      )}
      <h4>How country reports are selected</h4>
      <p>
        We select the newest usable dated report within{" "}
        {data.coverage.reportingYear} for each country, retaining its
        aggregation and coverage. If WHO and PAHO report the same endpoint, PAHO
        is preferred; if reporting resolutions tie on the same endpoint, the
        weekly record is preferred. A missing value stays missing unless a
        separate accepted reporting stream has a usable, explicitly dated
        report. Zero remains zero.
      </p>
      <p>
        Countries and reporting streams can use different definitions and
        publish revisions. Older-year reports are excluded; reports within 2026
        can still be months old. A dated zero is not evidence of no current
        transmission. US states use their own CDC jurisdiction reports when
        supplied. Canadian provincial counts are unavailable until verified
        reports for this year are connected. Absent state rows stay unavailable.
        Mexican state selections use national values, not local observations.
        This is a downloaded snapshot; refreshes are not automatic.
      </p>
      <h4>Official sources</h4>
      {Object.values(data.sourceProfiles)
        .filter((entry) => entry.reuseNotice)
        .map((entry) => (
          <p key={entry.source.id}>
            <a href={entry.source.landingUrl} target="_blank" rel="noreferrer">
              {entry.source.publisher} dengue report
            </a>
          </p>
        ))}
      <p>
        <a href={data.sourceProfiles["who-global-dengue"].source.landingUrl}>
          WHO Global dengue surveillance
        </a>
      </p>
      <p>
        <a href={data.sourceProfiles["paho-dengue"].source.landingUrl}>
          PAHO dengue country report
        </a>
      </p>
    </section>
  );
}
