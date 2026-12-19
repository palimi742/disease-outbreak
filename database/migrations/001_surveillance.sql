CREATE TABLE diseases (
  id text PRIMARY KEY,
  name text NOT NULL UNIQUE,
  aliases text[] NOT NULL
);

CREATE TABLE metrics (
  id text PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('count','rate','proportion')),
  unit text NOT NULL,
  definition text NOT NULL
);

CREATE TABLE sources (
  id text PRIMARY KEY,
  publisher text NOT NULL,
  metadata jsonb NOT NULL
);

CREATE TABLE locations (
  id text PRIMARY KEY,
  name text NOT NULL,
  level text NOT NULL CHECK (level IN ('country','subnational')),
  parent_id text REFERENCES locations DEFERRABLE INITIALLY DEFERRED,
  CHECK ((level = 'country') = (parent_id IS NULL)),
  CHECK (id <> parent_id)
);

CREATE TABLE datasets (
  id text PRIMARY KEY,
  disease_id text NOT NULL REFERENCES diseases,
  source_id text NOT NULL REFERENCES sources,
  metadata jsonb NOT NULL
);

CREATE TABLE dataset_metrics (
  dataset_id text REFERENCES datasets,
  metric_id text REFERENCES metrics,
  PRIMARY KEY (dataset_id, metric_id)
);

CREATE TABLE definitions (
  id text PRIMARY KEY,
  metadata jsonb NOT NULL
);

CREATE TABLE series (
  id text PRIMARY KEY,
  dataset_id text NOT NULL,
  metric_id text NOT NULL,
  location_id text NOT NULL REFERENCES locations,
  definition_id text NOT NULL REFERENCES definitions,
  dimensions jsonb NOT NULL,
  FOREIGN KEY (dataset_id, metric_id) REFERENCES dataset_metrics,
  UNIQUE (dataset_id, id),
  UNIQUE (dataset_id, metric_id, location_id, definition_id, dimensions)
);
CREATE INDEX series_by_area ON series(location_id, metric_id);

CREATE TABLE ingestion_runs (
  id text PRIMARY KEY,
  dataset_id text NOT NULL REFERENCES datasets,
  imported_at timestamptz NOT NULL DEFAULT transaction_timestamp(),
  content_digest text NOT NULL,
  metadata jsonb NOT NULL,
  UNIQUE (dataset_id, id)
);

-- Keep the full period (including calendar, date basis and aggregation) in the key.
CREATE TABLE observation_revisions (
  id text NOT NULL,
  dataset_id text NOT NULL,
  series_id text NOT NULL,
  run_id text NOT NULL,
  period jsonb NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  status text NOT NULL CHECK (status IN ('reported','missing','invalid','suppressed')),
  value numeric CHECK (value >= 0 AND value < 'Infinity'::numeric),
  details jsonb NOT NULL,
  PRIMARY KEY (run_id, id),
  UNIQUE (series_id, period, run_id),
  FOREIGN KEY (dataset_id, series_id) REFERENCES series(dataset_id, id),
  FOREIGN KEY (dataset_id, run_id) REFERENCES ingestion_runs(dataset_id, id),
  CHECK (period_start <= period_end),
  CHECK (period_start IS NOT DISTINCT FROM (period->>'start')::date
     AND period_end IS NOT DISTINCT FROM (period->>'end')::date),
  CHECK ((status = 'reported') = (value IS NOT NULL))
);
CREATE INDEX observations_by_series_date ON observation_revisions(series_id, period_end DESC);

-- The latest local import for a period is distinct from the globe's selection policy.
CREATE VIEW observations AS
SELECT DISTINCT ON (o.series_id, o.period)
  d.disease_id, s.metric_id, s.location_id, l.name AS location_name,
  d.source_id, s.dimensions, o.*, r.imported_at
FROM observation_revisions o
JOIN series s ON s.id = o.series_id
JOIN datasets d ON d.id = o.dataset_id
JOIN locations l ON l.id = s.location_id
JOIN ingestion_runs r ON r.id = o.run_id
ORDER BY o.series_id, o.period, r.imported_at DESC, r.id DESC;

-- Derived responses can be rebuilt. Historical measurements live above.
CREATE TABLE map_snapshots (
  path text PRIMARY KEY,
  payload jsonb NOT NULL
);
