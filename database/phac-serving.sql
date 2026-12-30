-- One-time owner setup, deliberately excluded from automatic migrations.
-- Execute in a transaction. Keep the role disabled until separately approved.
CREATE ROLE phac_serving_writer NOLOGIN NOINHERIT;
CREATE SCHEMA phac_serving;
REVOKE ALL ON SCHEMA phac_serving FROM PUBLIC;
CREATE VIEW phac_serving.map_snapshots AS SELECT path,payload FROM public.map_snapshots;
CREATE VIEW phac_serving.measles_pair AS SELECT path,payload FROM public.map_snapshots
  WHERE path IN ('measles.json','measles-details.json') WITH CASCADED CHECK OPTION;
CREATE VIEW phac_serving.ingestion_runs AS SELECT * FROM public.ingestion_runs
  WHERE dataset_id='phac-regional-measles' WITH CASCADED CHECK OPTION;
CREATE VIEW phac_serving.observation_revisions AS SELECT * FROM public.observation_revisions
  WHERE dataset_id='phac-regional-measles' WITH CASCADED CHECK OPTION;
CREATE VIEW phac_serving.datasets AS SELECT * FROM public.datasets WHERE id='phac-regional-measles';
CREATE VIEW phac_serving.series AS SELECT * FROM public.series WHERE dataset_id='phac-regional-measles';
CREATE VIEW phac_serving.locations AS SELECT * FROM public.locations WHERE id IN (SELECT location_id FROM phac_serving.series);
CREATE VIEW phac_serving.definitions AS SELECT * FROM public.definitions WHERE id IN (SELECT definition_id FROM phac_serving.series);
CREATE TABLE phac_serving.phac_serving_events (
  release_id text PRIMARY KEY, promotion_digest text UNIQUE NOT NULL,
  before_digest text NOT NULL, after_digest text NOT NULL,
  run_id text UNIQUE NOT NULL REFERENCES public.ingestion_runs(id),
  published_at timestamptz NOT NULL DEFAULT transaction_timestamp()
);
REVOKE ALL ON ALL TABLES IN SCHEMA phac_serving FROM PUBLIC;
GRANT USAGE ON SCHEMA phac_serving TO phac_serving_writer;
GRANT SELECT ON ALL TABLES IN SCHEMA phac_serving TO phac_serving_writer;
GRANT UPDATE(payload) ON phac_serving.measles_pair TO phac_serving_writer;
GRANT INSERT ON phac_serving.ingestion_runs,phac_serving.observation_revisions TO phac_serving_writer;
GRANT INSERT(release_id,promotion_digest,before_digest,after_digest,run_id) ON phac_serving.phac_serving_events TO phac_serving_writer;
