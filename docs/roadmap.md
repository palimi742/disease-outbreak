# Disease Tracker development roadmap

Updated: 2026-12-21 (local date).

## Product goal

A user can search for a supported disease, choose a location on the interactive globe, and see available surveillance measurements with their actual reporting dates, definitions and sources. The application should support new diseases through reusable data contracts and visualization components rather than requiring a rewrite of the globe.

The map is a surveillance explorer, not a real-time estimate of infection risk. Publication depends on verified source coverage and reuse terms. Missing, suppressed and invalid observations must never be presented as reported zero.

## Completed foundation (phases 1–4)

- [x] Interactive globe, disease and location search, legends and source details.
- [x] Influenza and dengue map datasets, shared surveillance contracts, and compact on-demand snapshots.
- [x] PostgreSQL storage for diseases, metrics, sources, locations, observations and revisions.
- [x] Neon development and production branches and read-only hosted Vercel map API.
- [x] Targeted production browser verification for dengue, influenza and influenza details.

See [project status](project-status.md) for evidence and limitations. Phase 5 verification below covers all published API resources and targeted browser regression checks; Mexico weekly-control behavior was checked locally. Broader UI regression coverage remains future work.

## Phase 5 — Dynamic disease catalog (complete)

The catalog is generated from published map data and is now the source of disease search in all data modes. The map API serves only published snapshots; Phase 6.4 resolves resources from the catalog and period indexes. All three code paths have been exercised locally, including real PostgreSQL and the hosted handlers in a production-style preview; Neon development integration, API parity and browser checks passed, and production snapshot parity and read-only-role permissions are verified after sync. The owner confirmed that the live Vercel API parity check and targeted browser tests passed.

- [x] **5.1 — Define the catalog contract:** stable disease IDs, names, aliases, supported metrics and available map/detail resources. See [disease catalog contract](disease-catalog.md).
- [x] **5.2 — Generate the catalog** from validated published snapshots. The static build and database import candidate share `disease-catalog.json`; see [catalog publication](disease-catalog.md#catalog-generation-and-publication-phase-52).
- [x] **5.3 — Expose a read-only endpoint** `GET /api/diseases` in hosted and local API code, with the generated static catalog for offline development.
- [x] **5.4 — Connect disease search:** search names and aliases, handle empty results and loading/retry states, and use stable IDs for selection.
- [x] Make diseases without published data unavailable for map selection rather than displaying a misleading empty map. Initially, only influenza and dengue are supported.
- [x] **5.5 — Verify all data modes:** static, local PostgreSQL, hosted-mode local preview, Neon development and live Vercel passed. Production sync and all 108 published API resources were verified, three invalid requests were rejected, and the dedicated read-only database role was preserved.

**Done when:** the frontend discovers supported diseases from the catalog, search works in all three data modes, published map resources and catalog entries agree, and automated tests cover missing/unpublished entries, errors and existing disease selection.

## Phase 6 — Reusable disease visualization (complete)

- [x] **6.1 — Shared visualization contract:** define observation lookup, metric identity and unit, color/description callbacks, selection state, legend configuration, source details and loading/retry. See [disease view contract](disease-view.md).
- [x] **6.2 — Disease adapters:** extract influenza (including Mexico) and dengue decisions into view adapters and select the active view by stable ID. Keep the existing components and data loaders compatible.
- [x] **6.3 — Generic visualization:** shared globe, legend, selection card and dialog consume adapter-provided presentation inputs. Existing disease panels retain source definitions, missing/zero handling, dates and geographic scope. Implementation complete; owner confirmed the nine-item manual regression checklist passed.
- [x] **6.4 — Generic data loading:** resolve map/detail paths from the catalog, validate period indexes and authorize only published paths on the API. Generate lazy static imports from the same validated publication set; retain session caching and retry behavior. Implementation complete; owner confirmed full local API parity (108 resources, five rejected requests). Build-budget and live hosted verification passed in Phase 6.6.
- [x] **6.5 — Specialized features:** keep one worldwide influenza test-positivity map and present Mexico's classified-case share, weekly history and patient settings as a separately labeled report in Learn more for Mexican states. Implementation complete; owner confirmed the live application works after Phase 6.6 verification.
- [x] **6.6 — Testing and deployment:** owner verified lint, build, loading budget, 106 of 107 JavaScript tests (known Alberta checksum exception), three Mexico Python tests, local PostgreSQL, Neon development and hosted API parity (108 resources and five rejected requests in each database mode). Owner confirmed the live application works after deployment; browser verification is owner-reported. See [project status](project-status.md).

**Done when:** a new compatible disease can be registered with a validated adapter, catalog metadata and published snapshots without modifying the main application or adding a separate globe implementation. Existing influenza and dengue data, source interpretations and specialized controls must remain intact, with Mexico's distinct report kept separate from the globe.

## Phase 7 — Expand disease coverage (next)

Candidate diseases are measles, cholera, COVID-19, malaria, RSV and mpox. These are research candidates, not claims that suitable datasets exist or are ready to publish. Select the third disease only after reviewing source availability and fitness.

For each disease:

- [ ] Identify official sources and review reuse terms, machine-readable access, geographic coverage, update cadence and reporting definitions.
- [ ] Record provenance and retain original source evidence as permitted by the source terms.
- [ ] Define the appropriate metric, unit, date basis, reporting period and geographic matching rules. Do not mix incomparable counts, rates or positivity measurements.
- [ ] Implement a source adapter, validate observations and build catalog/map/detail resources. Verify representative observations against the source.
- [ ] Import to Neon development, verify the globe and details, then publish to production through the validated workflow.
- [ ] Record limitations and remaining coverage gaps. Continue regional coverage research for the existing diseases as appropriate.

**Done when:** each accepted addition is searchable and renders validated observations on the globe with source, unit, reporting dates and explicit missing coverage. Repeat the same workflow for later diseases; do not set a target disease count at the expense of data quality.

## Phase 8 — Automated ingestion and operational monitoring

- [ ] Make retrieval repeatable per source, including authentication, licensing constraints and safe handling of manual-only sources.
- [ ] Introduce scheduled GitHub Actions with manual dispatch and a development-first validation workflow. Set schedules according to each source's actual publication cadence.
- [ ] Stage and validate complete inputs before publication; use transactional import and preserve the last valid snapshots when acquisition or validation fails.
- [ ] Provide narrowly scoped ingestion credentials separate from the public read API. Prevent overlapping runs, credential leakage and unnecessary database consumption.
- [ ] Record run status, source check time, data cutoff, publication time, failures and revision history. Show appropriate freshness in the application and establish alerts or review procedures.
- [ ] Add CI checks for formatting, lint, tests, builds and database migration/import checks. Document recovery and rollback procedures.

**Done when:** at least one suitable source is retrieved, validated and published on schedule without manual intervention, replay is safe, a simulated failure leaves the last accepted snapshot available, and other sources can be added incrementally.

## Phase 9 — Historical timelines and charts

- [ ] Design date-range and reporting-period queries using the stored historical observations and revisions.
- [ ] Provide a timeline and location-specific time series with coverage indicators and explicit reporting gaps.
- [ ] Distinguish historical observations from latest observations and revision dates. Preserve the existing current-view selection policies until deliberately changed.
- [ ] Add indexed, bounded queries and lazy chart loading where required.

**Done when:** users can explore previous periods without treating absent measurements as zero or silently combining incompatible reporting periods.

## Phase 10 — Compatible comparisons

- [ ] Define which observations can be compared based on their units, case definitions, geographic coverage and periods.
- [ ] Introduce side-by-side comparisons with clearly labeled metrics and dates; consider bivariate visualization only if the meaning remains interpretable.
- [ ] Prevent or clearly explain unsupported comparisons. Do not rank locations by disease risk using incomparable surveillance measurements.

**Done when:** supported comparisons preserve their original measurement context and incompatible comparisons are identified rather than misrepresented.

## Phase 11 — Optional AI features

- [ ] Consider natural-language search and filtering after the data pipeline is reliable.
- [ ] Ground generated explanations in published surveillance records, definitions and source links. Keep generated text visibly distinct from validated measurements.
- [ ] Evaluate usefulness, reliability, privacy and cost before enabling any AI service. Keep conventional search available.

**Done when:** optional AI features demonstrably improve exploration without inventing observations or being required to use the globe.

## Working agreement

- Keep local static, local database and hosted production modes working until a deliberate migration changes that policy.
- Use Neon development for migration and import testing before production; keep secrets out of Git and all frontend variables. See the [database guide](../database/README.md).
- Run Prettier on all changed files, relevant tests, lint and the production build before proposing a code commit. For documentation-only changes, check formatting, links and the diff.
- Use small commits with descriptive conventional commit messages. Tell the project owner when a commit is ready or made; do not silently commit or push.
- Update milestone checklists and [project status](project-status.md) when completion criteria are met. Distinguish implemented behavior from planned or unverified behavior.
