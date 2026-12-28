# Mexico state influenza source audit

Inspected 2026-12-15. No globe integration has been made in this audit.

## Official sources

- [DGE open data landing page](https://www.gob.mx/salud/documentos/datos-abiertos-152127?idiom=es)
- [Respiratory-virus CSV ZIP](https://datosabiertos.salud.gob.mx/gobmx/salud/datos_abiertos/datos_abiertos_influenza_covid19.zip)
- [Dictionary ZIP](https://datosabiertos.salud.gob.mx/gobmx/salud/datos_abiertos/diccionario_datos_abiertos.zip)
- [Weekly reports](https://www.gob.mx/salud/documentos/informes-semanales-para-la-vigilancia-epidemiologica-de-influenza-covid-19-y-otros-virus-respiratorios-2026?idiom=es)

Both ZIPs were downloaded and inspected. The data ZIP contains
`COVID19MEXICO.csv` (despite the broader respiratory-virus coverage), with
133,602 records and 42 columns. `FECHA_ACTUALIZACION` is 2026-12-14 throughout.
The case-level ZIP remains outside the repository; only the original dictionary
workbooks are preserved here. They are read-only sources, not app inputs.

## Verified fields and definitions

- `ID_REGISTRO`: no duplicate IDs found in this snapshot.
- `ENTIDAD_RES`: state of residence; all 32 state codes occur. Prefer for a
  residential geographic layer.
- `ENTIDAD_UM`: state of medical facility. Do not mix with residence geography.
- `FECHA_SINTOMAS`: symptom onset date; spans 2026-01-01 to 2026-12-13.
- `FECHA_INGRESO`: healthcare presentation/admission date; not a specimen date.
- `CLASIFICACION_FINAL_FLU`: 3 = PCR-confirmed influenza; 7 = negative for
  influenza (including positive for another respiratory virus); 4 = invalid;
  5 = not processed; 6 = suspected/no PCR sample or pending result.
- `RESULTADO_PCR` and `RESULTADO_PCR_COINFECCION`: pathogen result codes.
  Influenza codes 1, 2, 3, 4, 13, 14 match all 10,040 confirmed influenza
  classifications in either primary or coinfection result. Do not double-count
  a case when examining both fields.
- `ORIGEN`: 1 = USMER; 2 = outside USMER; 99 = unspecified. Retain these
  surveillance settings separately or explicitly label any pooled analysis.

Candidate metric: `100 * count(classification=3) / count(classification in [3,7])`.
This is a derived percentage among cases with a valid final influenza PCR
classification, grouped by symptom-onset period. It is not an official published
weekly specimen-positivity statistic, and the open data do not establish that
all negative records underwent identical laboratory panels. Check surveillance
protocol, reporting scope, and comparability before using one shared metric label
with CDC/PHAC specimen positivity. Exclude pending, invalid, unprocessed and
no-sample cases from this candidate denominator.

## Coverage audit

For symptom onset 2026-11-29 through 2026-12-05 (Sunday–Saturday):

- 1,898 confirmed/negative records: 392 confirmed and 1,506 negative.
- All 32 residence-state codes represented; 29 states have fewer than 100
  completed-result records.
- 1,874 records are USMER and 24 outside USMER; these figures pool both settings
  for audit coverage only, not as an approved production selection policy.
- Sonora (26): 32 confirmed / 80 confirmed-or-negative = 40.00%.
- Mexico City (09): 92 / 340 = 27.06%.
- Durango (10): 0 / 13 = 0%, with a very small sample.

Completed-result records by onset week ending: November 21 = 1,902 (32 states),
November 28 = 1,856 (32), December 5 = 1,898 (32), December 12 = 813 (31),
December 19 = 4 (2; a week still in progress at retrieval). Do not default to
the newest partial week or treat absent/unfinished reports as zero.

## Weekly PDF alternative

The week-48 report's Table 4 provides all 32 entities, cumulative seasonal
ETI/IRAG reported cases, confirmed influenza, a percentage, and deaths.
Its denominator is reported respiratory-illness cases and its period is the
season to date. It must not be labeled weekly laboratory positivity or silently
substituted on the existing weekly map. Prefer a separate metric/view if used.

## Connection plan

The globe already contains all 32 Mexican state shapes. Create an explicit
DGE two-digit code to feature-ID lookup, e.g. 26 -> MX-SON, 15 -> MX-MEX,
09 -> MX-CMX. Mexico City and Estado de Mexico are distinct. Validate all
32 mappings against the official entity catalog, not display-name guessing.

Prepare aggregate-only JSON keyed by state ID, onset-period dates, and
surveillance setting. Keep positives, valid-result denominator, metric definition,
source URL, snapshot date, and low-sample/missing statuses. Preserve the distinction
between observed zero positives and no completed tests. Add a DGE hook and
controls using the existing shared regional hook/details pattern once the
metric is approved for display. If the regional metric differs from positivity,
use its own label/legend; WHO fallback must remain explicitly labeled with its
own source, metric, and date. Do not silently interchange metrics.

## Surveillance and denominator validation: 2026-12-15

Decision: **not validated as directly comparable weekly influenza specimen
positivity**. A classification-based percentage is reproducible, but must be a
separately named metric until influenza-specific test completion is established.
No Mexico layer was added to the globe during this validation.

### Protocol evidence

Read the official [January 2024 standardized respiratory surveillance protocol](https://www.gob.mx/cms/uploads/attachment/file/894618/12_Lineamiento_Estandarizado_VE_y_Lab_Enf_Resp_Viral.pdf),
with a local copy beside this README. Printed page 32 (PDF page 31) describes
sentinel USMER surveillance: sample 10% of mild/outpatient suspected cases and
100% of severe/hospitalized cases, with additional sampling for pregnancy and
immediate postpartum cases. These are sampling targets, not audited compliance
rates in the 2026 data. The protocol's fixed count of sentinel facilities should
not be assumed current; 2026 reports indicate a different facility count.

Printed pages 57–59 (PDF pages 56–58) were rendered and visually inspected.
They explicitly allow different diagnostic pathways:

- Sequential: test SARS-CoV-2 first; influenza testing follows negative COVID
  results. A positive result can finish/report that diagnostic pathway.
- Simultaneous: multiplex RT-PCR for SARS-CoV-2 and influenza A/B.

The January 2024 document was the relevant official protocol located in this
review. A newer universally applicable influenza testing algorithm was not
verified. Its existence demonstrates possible pathway variation, not which
pathway each laboratory used in December 2026.

### Dataset evidence

The public dictionary defines `CLASIFICACION_FINAL_FLU=7` to include negatives
and cases positive for another respiratory virus. The CSV records final
classifications and pathogen results but contains no field identifying the
lab's sequential/multiplex pathway, actual influenza-specific panel completion,
or specimen-collection date. `TOMA_MUESTRA_LAB=1` means a sample was taken,
not that a valid influenza test was completed.

In the USMER subset of this snapshot, 3,213 influenza-negative classifications
have primary PCR result SARS-CoV-2 (34). Some may have multiplex results; others
may have followed a sequential algorithm. The public data cannot distinguish
these. They must not all be asserted to be verified influenza-negative tests.
Simply excluding all COVID-positive cases also is not a validated correction:
it can exclude truly influenza-tested multiplex negatives and changes the
sample population. Do not infer negative influenza from a different pathogen
alone, or count primary and coinfection fields as separate specimens.

### Scope and sensitivity

`denominator-audit-2026-12-15.json` stores aggregate-only calculations from the
same 2026-12-14 data snapshot. USMER-only observations are used here; outside-
USMER observations are excluded rather than pooled into the sentinel layer.

For onset 2026-11-29 through 2026-12-05:

- 383 confirmed classifications and 1,491 negatives: 383 / 1,874 = 20.44%.
- Outpatients: 160 / 450 = 35.56%; hospitalized: 223 / 1,424 = 15.66%.
- 2,481 records remain suspected; their test-completion status cannot be inferred
  as a negative. An additional 33 have not been processed.
- Three of the 1,491 negatives have primary SARS-CoV-2 results. Excluding these
  changes the percentage to 20.47%, a sensitivity calculation, not a correction.

Across the entire available 2026 USMER snapshot, confirmed / (confirmed +
negative) is 9,966 / 70,811 = 14.07%. Excluding the 3,213 ambiguous COVID-primary
negatives produces 14.74%. Neither figure is a population infection estimate.
Different outpatient/hospitalized mixes and sampling fractions can affect
state comparisons. Do not invert the 10% sampling target to estimate incidence.

### Recommended display contract

If proceeding with the public microdata, use a separate metric such as
**Influenza-confirmed share of classified USMER cases (%)**:

- Numerator: unique `ID_REGISTRO` with `ORIGEN=1` and flu classification 3.
- Denominator: unique USMER records with flu classification 3 or 7.
- Exclude classifications 4, 5, 6; keep their counts as completion/context data.
- Group by state of residence (`ENTIDAD_RES`) and explicit symptom-onset dates.
- Keep outpatient and hospitalized strata distinct or clearly label pooled
  results and show their composition; do not assert representativeness.
- Preserve snapshot date, classification rule, counts, and small-sample labels.
- Do not mix this measure with WHO/CDC/PHAC specimen positivity under a single
  metric label or use national specimen positivity as an unlabeled replacement.

For the existing test-positivity layer, retain WHO national fallback for Mexico.
The evidence needed to validate a true state influenza-test denominator is
influenza-specific completed positive/negative counts, or laboratory/method
metadata demonstrating which classified records actually received influenza
PCR tests. No such complete state-level denominator was verified in this audit.

## Classification metric implemented

The app now provides a separate Mexico classification metric mode with a blue
0–100% legend. Other countries are outside this metric's scope and shown gray;
WHO test positivity is never substituted into classified-case share.
Outpatient is the default patient setting; hospitalized and explicitly pooled
settings are selectable. Pooled details show each setting's numerator and
denominator separately. Denominators below 100 are labeled small samples.

`npm run prepare:mexico` reads the original ZIP (ignored by Git) and creates
aggregate-only `src/data/surveillance/mexico-influenza.json` with no patient identifiers or
individual records. It preserves all available 2026 symptom-onset weeks and
all 32 state IDs across the three patient-setting modes. Default week ending
is December 5, 2026: the latest ending at least seven days before the snapshot,
not a guarantee of reporting completeness. Partial weeks remain selectable
and are marked when still in progress at the snapshot. All data are provisional.

The saved ZIP is `datos-abiertos-2026-12-14.zip`. To refresh, download from the
official source, preserve the dated ZIP, and update the input path in
`scripts/prepare/prepare-mexico.py`. Run `npm run test:mexico` and the JS tests after
regeneration. The script validates unique case IDs, residence codes, patient
settings and classifications. Only `ORIGEN=1` enters output aggregates.
