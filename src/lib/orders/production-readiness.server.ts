/**
 * Production PostgreSQL readiness probe used only by /healthz?deep=1.
 *
 * It reads PostgreSQL catalog metadata only. No order rows, customer data,
 * provider tokens or secret values are selected, and the transaction is READ ONLY.
 */
import { durableOrderStoreConfigured, pppDatabasePool } from "./database.server";
import type { PppSqlPool } from "./postgres-transactions.server";

export interface ProductionDatabaseReadiness {
  configured: boolean;
  connected: boolean;
  roleRestricted: boolean;
  privilegesReady: boolean;
  schemaReady: boolean;
  tablesReady: boolean;
  functionsReady: boolean;
  ready: boolean;
  reason: "ok" | "not_configured" | "query_failed";
}

interface ReadinessRow {
  schema_present: boolean;
  role_restricted: boolean;
  privileges_ready: boolean;
  tables_ready: boolean;
  functions_ready: boolean;
}

const CACHE_MS = 60_000;
let cache: { at: number; value: ProductionDatabaseReadiness } | null = null;

const READINESS_SQL = String.raw`
WITH expected_tables(name) AS (
  VALUES
    ('orders'),
    ('inbound_webhooks'),
    ('fulfillment_outbox'),
    ('integration_tokens')
),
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
      FROM pg_catalog.pg_policies AS p
      CROSS JOIN tenant_guard AS guard
      WHERE p.schemaname = 'ppp' AND p.tablename = e.name
    ), false) AS tenant_policy_ready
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
),
role_state AS (
  SELECT
    current_user = session_user AND
    coalesce(r.rolcanlogin, false) AND
    NOT coalesce(r.rolsuper, true) AND
    NOT coalesce(r.rolbypassrls, true) AS restricted
  FROM pg_catalog.pg_roles AS r
  WHERE r.rolname = current_user
),
privilege_state AS (
  SELECT
    coalesce(has_schema_privilege(to_regnamespace('ppp'), 'USAGE'), false) AND
    (
      SELECT count(*) = 2 AND bool_and(has_sequence_privilege(seq.oid, 'USAGE'))
      FROM pg_catalog.pg_class AS seq
      JOIN pg_catalog.pg_namespace AS ns ON ns.oid = seq.relnamespace
      WHERE ns.nspname = 'ppp'
        AND seq.relkind = 'S'
        AND seq.relname IN ('inbound_webhooks_id_seq', 'fulfillment_outbox_id_seq')
    ) AS ready
)
SELECT
  EXISTS (SELECT 1 FROM pg_catalog.pg_namespace WHERE nspname = 'ppp') AS schema_present,
  coalesce((SELECT restricted FROM role_state), false) AS role_restricted,
  coalesce((SELECT ready FROM privilege_state), false) AS privileges_ready,
  coalesce((
    SELECT count(*) = 4 AND bool_and(
      present AND rls_active AND runtime_grants AND rls_enabled AND rls_forced
      AND policy_count = 1 AND tenant_policy_ready
    )
    FROM table_metadata
  ), false) AS tables_ready,
  coalesce((
    SELECT count(*) = 5 AND bool_and(coalesce(
      p.prokind = 'f' AND NOT p.prosecdef AND has_function_privilege(p.oid, 'EXECUTE'),
      false
    ))
    FROM expected_functions AS f
    LEFT JOIN pg_catalog.pg_proc AS p ON p.oid = to_regprocedure(f.signature)
  ), false) AS functions_ready
`;

function failed(
  reason: "not_configured" | "query_failed",
  configured: boolean,
): ProductionDatabaseReadiness {
  return {
    configured,
    connected: false,
    roleRestricted: false,
    privilegesReady: false,
    schemaReady: false,
    tablesReady: false,
    functionsReady: false,
    ready: false,
    reason,
  };
}

export async function probeProductionDatabaseReadiness(
  pool: PppSqlPool,
): Promise<ProductionDatabaseReadiness> {
  let connected = false;
  const client = await pool.connect();
  connected = true;
  try {
    await client.query("BEGIN TRANSACTION READ ONLY");
    await client.query("SET LOCAL statement_timeout = '10s'");
    await client.query("SET LOCAL lock_timeout = '2s'");
    const result = await client.query<ReadinessRow>(READINESS_SQL);
    await client.query("COMMIT");
    const row = result.rows[0];
    if (!row) return { ...failed("query_failed", true), connected };
    const value: ProductionDatabaseReadiness = {
      configured: true,
      connected,
      roleRestricted: row.role_restricted === true,
      privilegesReady: row.privileges_ready === true,
      schemaReady: row.schema_present === true,
      tablesReady: row.tables_ready === true,
      functionsReady: row.functions_ready === true,
      ready: false,
      reason: "query_failed",
    };
    value.ready =
      value.connected &&
      value.roleRestricted &&
      value.privilegesReady &&
      value.schemaReady &&
      value.tablesReady &&
      value.functionsReady;
    value.reason = value.ready ? "ok" : "query_failed";
    return value;
  } catch {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Keep the original failure opaque and never expose database details.
    }
    return { ...failed("query_failed", true), connected };
  } finally {
    client.release();
  }
}

export async function productionDatabaseReadiness(
  now = Date.now(),
): Promise<ProductionDatabaseReadiness> {
  if (cache && now - cache.at < CACHE_MS) return cache.value;
  if (!durableOrderStoreConfigured()) {
    const value = failed("not_configured", false);
    cache = { at: now, value };
    return value;
  }
  const value = await probeProductionDatabaseReadiness(await pppDatabasePool()).catch(() =>
    failed("query_failed", true),
  );
  cache = { at: now, value };
  return value;
}

export function resetProductionDatabaseReadinessForTests(): void {
  cache = null;
}
