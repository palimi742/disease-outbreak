import { formatDate } from "../../lib/formatDate.js";
export default function GlobalDengueDetails({ data, observation }) {
  const source = observation?.source;
  const profile = source ? data.sourceProfiles[source.id] : null;
  const name =
    observation?.sourceDetails.COUNTRY ??
    observation?.sourceDetails.countryName;
  return (
    <section>
      <h3>Worldwide dengue reports</h3>
      <p>{data.description}</p>
      <p>
        The map combines official WHO and PAHO country reports. It currently has{" "}
        {data.coverage.reportedLocations} reported values:{" "}
        {data.coverage.weekly} weekly reports and {data.coverage.monthly}{" "}
        monthly reports. Countries without a usable report remain gray.
      </p>
      <p>
        These are counts for each country's own reporting period, not a
        synchronized comparison of disease risk. A month covers more time than a
        week. No counts are summed, divided into different periods, or converted
        into incidence.
      </p>
      {observation ? (
        <>
          <h4>{name} — national observation</h4>
          <p>
            {observation.status === "reported"
              ? `${observation.value.toLocaleString("en-US")} reported cases`
              : "No reported value"}{" "}
            in this {observation.period.granularity}:{" "}
            {formatDate(observation.period.start)} to{" "}
            {formatDate(observation.period.end)}.
          </p>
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
            <a href={source.landingUrl}>{source.publisher} dengue source</a>
          </p>
          <p>{source.attribution}</p>
          <p>{profile.definition}</p>
          <dl>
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
          {profile.adaptation ? (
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
          Select a country to see its reporting dates, case definition, source
          and license details.
        </p>
      )}
      <h4>How country reports are selected</h4>
      <p>
        We select the newest usable closed reporting interval for each country.
        If WHO and PAHO report the same endpoint, PAHO is preferred; if
        reporting resolutions tie on the same endpoint, the weekly record is
        preferred. A missing value stays missing unless a separate accepted
        reporting stream has a usable, explicitly dated report. Zero remains
        zero.
      </p>
      <p>
        Countries and reporting streams can use different definitions and
        publish revisions. Some reports are old. A dated zero is not evidence of
        no current transmission. State/province selections use national values,
        not local observations. This is a downloaded snapshot; refreshes are not
        automatic.
      </p>
      <h4>Official sources</h4>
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
