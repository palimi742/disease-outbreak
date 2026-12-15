# Project status

Updated: 2026-12-15.

## Current goal

Prove reliable disease switching between influenza and dengue using a shared observation model.

## Completed

- Influenza globe and source-specific WHO, CDC, PHAC, and Mexico data preparation.
- Shared data model design draft in `shared-data-model.md` (proposed; not implemented).
- Data organization: map boundaries/codes/attribution in `src/data/geography/`; prepared app snapshots in `src/data/surveillance/`; provider downloads and notes in `data/raw/`.
- Official PAHO regional CSV exports and provenance in `data/raw/paho/dengue/`. These verify interactive export, not country coverage or an unattended API.
- File reorganization verification: lint, production build, 32 JavaScript tests, and 3 Python tests passed. The existing large-bundle warning remains.

## Next task

Obtain a small official PAHO country-level dengue sample with country identifiers, reporting cutoffs, and exact measurement definitions. Regional totals already saved cannot color individual countries. Verify reuse terms and a repeatable extraction before ingestion.

Then implement the shared contract and influenza parity checks, add the dengue adapter, and connect disease switching with metric-specific units and legends. Follow the README future implementation sequence; database/API and automated updates follow the two-disease proof. AI product features remain last.

## Boundaries

No dengue runtime integration, database, scheduled ingestion, or AI product features are implemented in this checkpoint. Changes remain local and uncommitted. The pre-existing `.gitignore` rule excluding `docs/shared-data-model.md` was preserved; that draft remains local unless the rule is intentionally changed.
