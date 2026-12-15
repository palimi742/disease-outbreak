import { hasClassifiedShare, patientSettings } from "../../lib/mexicoInfluenza";
import { formatDateRange } from "../../lib/formatDate";

export default function MexicoDetails({
  area,
  observation: row,
  breakdown,
  patientSetting,
}) {
  if (!area)
    return <p>Click a Mexican state to inspect its classified-case share.</p>;
  if (area.properties.adm0_a3 !== "MEX")
    return (
      <p>
        {area.properties.name}: this metric covers Mexican states only. Select
        test positivity to return to worldwide data.
      </p>
    );
  return (
    <section aria-live="polite">
      <h2>{area.properties.name}</h2>
      <p>State of residence — {patientSettings[patientSetting]} — USMER only</p>
      {row && (
        <p>Symptom onset: {formatDateRange(row.periodStart, row.periodEnd)}</p>
      )}
      {hasClassifiedShare(row) ? (
        <>
          <strong className="positivity-value">{row.value.toFixed(2)}%</strong>
          <p>
            {row.confirmed.toLocaleString()} confirmed /{" "}
            {row.classified.toLocaleString()} confirmed-or-negative classified
            cases
          </p>
          <p>{row.negative.toLocaleString()} negative classifications</p>
          {row.smallSample && (
            <p>Small denominator: fewer than 100 classified cases.</p>
          )}
        </>
      ) : (
        <p>
          No completed positive/negative classifications for this state, setting
          and week.
        </p>
      )}
      {row && (
        <p>
          Excluded from denominator: {row.suspected.toLocaleString()} suspected,{" "}
          {row.invalid.toLocaleString()} invalid,{" "}
          {row.unprocessed.toLocaleString()} unprocessed. Reporting is
          provisional.
        </p>
      )}
      {patientSetting === "pooled" && (
        <>
          <p>Pooled result combines differently sampled patient settings:</p>
          {breakdown.map((item) => (
            <p key={item.patientSetting}>
              {patientSettings[item.patientSetting]}: {item.confirmed}/
              {item.classified} (
              {hasClassifiedShare(item)
                ? `${item.value.toFixed(2)}%`
                : "unavailable"}
              )
            </p>
          ))}
        </>
      )}
    </section>
  );
}
