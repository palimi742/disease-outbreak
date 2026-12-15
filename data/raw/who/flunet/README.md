# WHO FluNet source files

Downloaded on **2026-12-15** from the [WHO influenza surveillance outputs page](https://www.who.int/teams/global-influenza-programme/surveillance-and-monitoring/influenza-surveillance-outputs).

| File                   | Download option                    | Git tracking                 |
| ---------------------- | ---------------------------------- | ---------------------------- |
| `VIW_FNT.csv`          | Download the FluNet dataset (CSV)  | Ignored; download separately |
| `VIW_FLU_METADATA.csv` | Download the data dictionary (CSV) | Tracked                      |

To retrieve the files, open the source page, find **Download data**, and use the two options listed above. Save the downloads in this directory with these filenames.

Keep these original files unchanged. The download date records when the files were retrieved, not the reporting periods covered by the observations. Update this date when replacing the downloads.

## Preparing data for the globe

Run `npm run prepare:flunet` from the project root. This writes
`src/data/surveillance/influenza.json` using the last 104 calendar weeks ending at the
latest reporting week in the CSV. Run `npm run test:flunet` to check the
processing rules.

The script parses CSV with D3 and removes NUL bytes in memory. It removes
exact duplicate rows by comparing every CSV column across the whole input,
then validates ISO week dates and groups by country, week, and surveillance
source (`SENTINEL`, `NONSENTINEL`, or `NOTDEFINED`). These source-specific
observations are retained separately, including non-preferred sources.
`preferredForPositivity` preserves the `PSOURCE_PPOS_INF=1` flag as metadata.
Different records within the same country/week/source are marked
`conflicting_source_records`, with null metrics and a null preferred flag.
Sources are never summed or substituted. Missing counts remain null; zero
stays zero.

Positivity prefers `100 * INF_ALL / (INF_ALL + INF_NEGATIVE)`, using counts
reported by sampling week. If negatives are missing, it falls back to
`100 * INF_ALL / SPEC_PROCESSED_NB` when processed specimens are positive and
at least as large as detections. Zero total results and malformed counts do
not trigger fallback. Missing detections always leave positivity unavailable.
Counts must be nonnegative safe integers; malformed counts flag the record.
Percentages are rounded to two decimal places.

Each observation retains `negative` and `processed`, plus `denominatorMethod`
(`positive_plus_negative`, `processed_specimens`, or null) and
`denominatorValue`. `denominatorMismatch` is true or false when positive,
negative, and processed counts are present, and null otherwise. A mismatch
is informational and does not invalidate the preferred results calculation.
`denominatorSummary` totals the methods used and mismatches across the output.

The percentage describes surveillance specimens, not population infection
prevalence. Processing and sampling weeks can differ, and surveillance
systems vary by country. The interface should label the method and count.

The JSON uses schema version 3 and includes source metadata, issue counts,
and preprocessing totals (including exact duplicates removed across the full
input). Record identity is country + week + surveillance source.
Coverage by week counts unique countries with any usable source and also
provides separate source counts under `bySource`. Overall coverage does not
imply that sources should be combined in the interface.
`suggestedWeek` is the latest week reaching at least 90% of the maximum valid
country coverage across the last 12 observed weeks. This is an app heuristic,
not a WHO assessment of completeness. Weeks with no country rows are absent;
the interface must treat absent observations as unavailable, never zero.

Country codes still need a lookup to the numeric IDs used by the globe.
These records contain national observations and do not provide state-level data.
