import { patientSettings } from "../../lib/mexicoInfluenza";
import { formatDate, formatDateRange } from "../../lib/formatDate";

export default function MexicoControls({ data }) {
  return (
    <section
      className="data-controls"
      aria-label="Mexico state report controls"
    >
      <label>
        Symptom-onset week{" "}
        <select
          value={data.periodEnd}
          onChange={(event) => data.setPeriodEnd(event.target.value)}
        >
          {[...data.periods].reverse().map((period) => (
            <option key={period.periodEnd} value={period.periodEnd}>
              {formatDateRange(period.periodStart, period.periodEnd)}
              {period.inProgressAtSnapshot ? " (in progress at snapshot)" : ""}
            </option>
          ))}
        </select>
      </label>
      <label>
        Patient setting{" "}
        <select
          value={data.patientSetting}
          onChange={(event) => data.setPatientSetting(event.target.value)}
        >
          {Object.entries(patientSettings).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <span aria-live="polite">
        {data.ready && `${data.validCount} states with classified cases — `}
        USMER only — snapshot {formatDate(data.source.snapshotDate)}
      </span>
    </section>
  );
}
