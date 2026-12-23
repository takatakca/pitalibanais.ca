-- PPP operational catalog readiness report (READ ONLY, NO CUSTOMER DATA).
-- This deliberately reads only PostgreSQL catalog metadata and pg_policies.
-- It does NOT apply migrations, look up orders, inspect tokens or validate backups.
-- Run with psql -X -qAt -v ON_ERROR_STOP=1 -v app_role=ppp_app -f <this file>
-- The operator must connect to the already-authorized PPP PostgreSQL instance.
BEGIN TRANSACTION READ ONLY;
SET LOCAL search_path = pg_catalog;
SET LOCAL statement_timeout = '10s';
SET LOCAL lock_timeout = '2s';

WITH expected_tables(name) AS (
  VALUES
    ('orders'),
    ('inbound_webhooks'),
    ('fulfillment_outbox'),
    ('integration_tokens')
),
-- PostgreSQL 16 rendering of the ALL policy in migrations 0001 and 0004.
-- Deliberately reject unknown policy shapes, including extra permissive policies.
tenant_guard(predicate) AS (
  VALUES ($guard$(tenant_id = NULLIF(current_setting('ppp.tenant_id'::text, true), ''::text))$guard$)
),
table_metadata AS (
  SELECT
    e.name,
    (c.oid IS NOT NULL) AS present,
    coalesce(row_security_active(c.oid), false) AS rls_active,
    coalesce(
      has_table_privilege(c.oid, 'SELECT') AND
      has_table_privilege(c.oid, 'INSERT') AND
      has_table_privilege(c.oid, 'UPDATE') AND
      NOT has_table_privilege(c.oid, 'DELETE,TRUNCATE,TRIGGER'),
      false
    ) AS runtime_grants,
    coalesce(c.relrowsecurity, false) AS rls_enabled,
    coalesce(c.relforcerowsecurity, false) AS rls_forced,
    (
      SELECT count(*)::integer
      FROM pg_catalog.pg_policies AS p
      WHERE p.schemaname = 'ppp' AND p.tablename = e.name
    ) AS policy_count,
    coalesce((
      SELECT count(*) = 1 AND bool_and(coalesce(
        p.cmd = 'ALL' AND p.permissive = 'PERMISSIVE' AND p.roles = '{public}'::name[] AND
        p.qual = guard.predicate AND p.with_check = guard.predicate,
        false
      ))
      FROM pg_catalog.pg_policies AS p CROSS JOIN tenant_guard AS guard
      WHERE p.schemaname = 'ppp' AND p.tablename = e.name
    ), false) AS policies_reference_verified_tenant
  FROM expected_tables AS e
  LEFT JOIN pg_catalog.pg_namespace AS n ON n.nspname = 'ppp'
  LEFT JOIN pg_catalog.pg_class AS c
    ON c.relnamespace = n.oid
    AND c.relname = e.name
    AND c.relkind IN ('r', 'p')
),
expected_functions(label, signature) AS (
  VALUES
    ('create_order_once', 'ppp.create_order_once(text,text,text,text,jsonb,text)'),
    ('record_verified_clover_payment', 'ppp.record_verified_clover_payment(text,text,text,text,text)'),
    ('claim_due_fulfillment', 'ppp.claim_due_fulfillment(integer,integer)'),
    ('finish_fulfillment', 'ppp.finish_fulfillment(bigint,uuid,boolean,boolean,text,boolean)'),
    ('quarantine_expired_prints', 'ppp.quarantine_expired_prints()')
)
SELECT jsonb_build_object(
  'probe', 'ppp_catalog_readiness_v2',
  'schema_present', EXISTS (
    SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'ppp'
  ),
  'role', jsonb_build_object(
    'connected_as_expected', current_user = :'app_role' AND session_user = current_user,
    'schema_usage', coalesce(has_schema_privilege(to_regnamespace('ppp'), 'USAGE'), false),
    'sequence_usage', (
      SELECT count(*) = 2 AND bool_and(has_sequence_privilege(seq.oid, 'USAGE'))
      FROM pg_catalog.pg_class seq
      JOIN pg_catalog.pg_namespace ns ON ns.oid = seq.relnamespace
      WHERE ns.nspname = 'ppp' AND seq.relkind = 'S'
        AND seq.relname IN ('inbound_webhooks_id_seq', 'fulfillment_outbox_id_seq')
    ),
    'present', EXISTS (
      SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = :'app_role'
    ),
    'can_login', coalesce((
      SELECT rolcanlogin FROM pg_catalog.pg_roles WHERE rolname = :'app_role'
    ), false),
    'no_superuser', coalesce((
      SELECT NOT rolsuper FROM pg_catalog.pg_roles WHERE rolname = :'app_role'
    ), false),
    'no_bypassrls', coalesce((
      SELECT NOT rolbypassrls FROM pg_catalog.pg_roles WHERE rolname = :'app_role'
    ), false)
  ),
  'tables', (
    SELECT jsonb_object_agg(name, jsonb_build_object(
      'present', present,
      'rls_active', rls_active,
      'runtime_grants', runtime_grants,
      'rls_enabled', rls_enabled,
      'rls_forced', rls_forced,
      'policy_count', policy_count,
      'policies_reference_verified_tenant', policies_reference_verified_tenant
    ))
    FROM table_metadata
  ),
  'functions', (
    SELECT jsonb_object_agg(
      label, coalesce(
        p.prokind = 'f' AND NOT p.prosecdef AND has_function_privilege(p.oid, 'EXECUTE'),
        false
      )
    )
    FROM expected_functions f
    LEFT JOIN pg_catalog.pg_proc p ON p.oid = to_regprocedure(f.signature)
  ),
  'not_verified', jsonb_build_array(
    'migration_history',
    'backup_and_restore',
    'clover_checkout_and_payment',
    'signed_webhook_delivery_and_replay',
    'refund',
    'physical_single_print_and_recovery',
    'smtp_receipt_delivery'
  )
)::text AS readiness_report;

COMMIT;
