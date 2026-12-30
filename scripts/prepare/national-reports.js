import { allCountries } from "../../src/lib/globeAreas.js";
import { countryCodeFor } from "../../src/lib/influenza.js";
import { pahoWeekPeriod } from "../../src/lib/surveillance/pahoCalendar.js";
import { nationalBundle } from "../../src/lib/surveillance/whoNational.js";
const who = "World Health Organization";
const reports = {
  cholera: [
    who,
    "https://www.who.int/publications/journals/weekly-epidemiological-record/wer101-48",
    "Weekly Epidemiological Record 101-48, Table 1, cumulative cholera and AWD column",
    "2026-01-01",
    "2026-10-25",
    29,
    340233,
  ],
  mpox: [
    who,
    "https://cdn.who.int/media/docs/default-source/_sage-2026/multi-country-outbreak-of-mpox--external-situation-report_68.pdf?download=true",
    "Mpox situation report 68, July 31, 2026, page 1, five global June country rows",
    "2026-06-01",
    "2026-06-30",
    5,
    834,
  ],
  west_nile: [
    "European Centre for Disease Prevention and Control",
    "https://www.ecdc.europa.eu/en/public-health-events/2026-evd-00025/2026-12-11",
    "West Nile virus surveillance, December 11, 2026, EU/EEA and candidate country human cases",
    "2026-01-01",
    "2026-12-02",
    20,
    2070,
  ],
  yellow_fever: [
    "Pan American Health Organization",
    "https://www.paho.org/sites/default/files/2026/12/10dec2026pheyellowfeveralertfinalen0.pdf",
    "Yellow fever alert, December 10, 2026, page 1, EW 1–47",
    pahoWeekPeriod(2026, 1).start,
    pahoWeekPeriod(2026, 47).end,
    6,
    111,
  ],
};
export function reportBundles(extract, artifact, codes) {
  const names = new Map(
    allCountries.map((area) => [countryCodeFor(area), area.properties.name]),
  );
  return Object.entries(reports).map(
    ([id, [publisher, landingUrl, table, start, end, expected, total]]) => {
      const values = Object.entries(extract[id]);
      if (
        values.length !== expected ||
        values.some(([, v]) => !Number.isSafeInteger(v) || v < 0) ||
        values.reduce((sum, [, v]) => sum + v, 0) !== total
      )
        throw new Error("Report reconciliation failed for " + id);
      const monthly = id === "mpox";
      const period = {
        start,
        end,
        calendar: id === "yellow_fever" ? "PAHO" : "Gregorian",
        year: 2026,
        granularity: monthly ? "month" : "irregular",
        aggregation: monthly ? "interval" : "year_to_date",
        dateBasis: "unspecified",
      };
      const rows = values.map(([code, value]) => {
        if (!names.has(code)) throw new Error("Unknown report country " + code);
        return {
          code,
          name: names.get(code),
          period,
          value,
          components: null,
          locator: table + " / " + code,
          sourceDetails: { code, value, table },
        };
      });
      return nationalBundle(
        id,
        rows,
        {
          artifact,
          retrievedOn: "2026-12-29",
          source: {
            id: "report-" + id,
            publisher,
            landingUrl,
            attribution:
              table + ". Country counts transcribed December 29, 2026.",
            license: { id: "REVIEW-PENDING", url: landingUrl },
          },
        },
        new Set([...Object.values(codes), "XKX"]),
      );
    },
  );
}
