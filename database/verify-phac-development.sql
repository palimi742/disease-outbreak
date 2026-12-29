-- Read-only. Run as the development owner after initializing the private schemas.
WITH expected(name, login, baseline_read, archive_access, ledger_access) AS (
  VALUES ('tracker_api', true, true, false, false),
         ('phac_ingestion_writer', false, true, true, false),
         ('phac_publication_writer', false, false, false, true)
), checks AS (
  SELECT e.name AS role_name,
    r.oid IS NOT NULL AND r.rolcanlogin = e.login
      AND NOT (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole OR r.rolreplication OR r.rolbypassrls)
      AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member = r.oid)
      AND NOT has_database_privilege(r.oid, current_database(), 'CREATE') AS role_ok,
    has_table_privilege(r.oid, 'public.map_snapshots', 'SELECT') = e.baseline_read
      AND (NOT e.baseline_read OR has_schema_privilege(r.oid, 'public', 'USAGE'))
      AND NOT has_schema_privilege(r.oid, 'public', 'CREATE')
      AND NOT has_table_privilege(r.oid, 'public.map_snapshots', 'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES')
      AND NOT has_any_column_privilege(r.oid, 'public.map_snapshots', 'INSERT,UPDATE,REFERENCES') AS public_ok,
    has_schema_privilege(r.oid, 'phac_ingestion_dev', 'USAGE') = e.archive_access
      AND NOT has_schema_privilege(r.oid, 'phac_ingestion_dev', 'CREATE')
      AND has_column_privilege(r.oid, 'phac_ingestion_dev.accepted_releases', 'raw_files', 'SELECT') = e.archive_access
      AND has_table_privilege(r.oid, 'phac_ingestion_dev.accepted_releases', 'INSERT') = e.archive_access
      AND has_table_privilege(r.oid, 'phac_ingestion_dev.observation_revisions', 'INSERT') = e.archive_access AS archive_ok,
    has_schema_privilege(r.oid, 'phac_publication_dev', 'USAGE') = e.ledger_access
      AND NOT has_schema_privilege(r.oid, 'phac_publication_dev', 'CREATE')
      AND has_table_privilege(r.oid, 'phac_publication_dev.map_snapshots', 'SELECT') = e.ledger_access
      AND has_table_privilege(r.oid, 'phac_publication_dev.accepted_candidate_metadata', 'SELECT') = e.ledger_access
      AND has_table_privilege(r.oid, 'phac_publication_dev.reviewed_releases', 'SELECT') = e.ledger_access
      AND has_table_privilege(r.oid, 'phac_publication_dev.reviewed_releases', 'INSERT') = e.ledger_access AS ledger_ok,
    NOT EXISTS (
      SELECT FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname IN ('phac_ingestion_dev', 'phac_publication_dev')
        AND c.relkind IN ('r','p','v','f','m')
        AND (
          has_table_privilege(r.oid, c.oid, 'DELETE,TRUNCATE,TRIGGER,REFERENCES')
          OR has_any_column_privilege(r.oid, c.oid, 'REFERENCES')
          OR (NOT (n.nspname = 'phac_ingestion_dev' AND e.archive_access AND c.relname IN ('sources','datasets','locations'))
              AND has_any_column_privilege(r.oid, c.oid, 'UPDATE'))
          OR (NOT (CASE WHEN n.nspname = 'phac_ingestion_dev' THEN e.archive_access ELSE e.ledger_access END)
              AND has_any_column_privilege(r.oid, c.oid, 'SELECT,INSERT'))
        )
    ) AS isolation_ok
  FROM expected e LEFT JOIN pg_roles r ON r.rolname = e.name
)
SELECT * FROM checks ORDER BY role_name;
