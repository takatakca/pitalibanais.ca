#!/usr/bin/env node
// Fail closed on incomplete PostgreSQL structural readiness evidence.
// Input is ONE catalog-only JSON line, never order rows, secrets or token values.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const requiredTables = Object.freeze([
  "orders",
  "inbound_webhooks",
  "fulfillment_outbox",
  "integration_tokens",
]);

export const requiredFunctions = Object.freeze([
  "create_order_once",
  "record_verified_clover_payment",
  "claim_due_fulfillment",
  "finish_fulfillment",
  "quarantine_expired_prints",
]);

export function validateReadiness(report) {
  if (!report || report.probe !== "ppp_catalog_readiness_v2") {
    return ["invalid_probe"];
  }

  const failures = [];
  if (report.schema_present !== true) failures.push("schema_missing");

  const role = report.role ?? {};
  if (role.connected_as_expected !== true) failures.push("unexpected_database_session");
  if (role.schema_usage !== true) failures.push("schema_usage_missing");
  if (role.sequence_usage !== true) failures.push("sequence_usage_missing");
  if (role.present !== true) failures.push("runtime_role_missing");
  if (role.can_login !== true) failures.push("runtime_role_cannot_login");
  if (role.no_superuser !== true) failures.push("runtime_role_superuser_or_unknown");
  if (role.no_bypassrls !== true) failures.push("runtime_role_bypassrls_or_unknown");

  for (const table of requiredTables) {
    const state = report.tables?.[table] ?? {};
    if (state.present !== true) failures.push(table + "_missing");
    if (state.rls_active !== true) failures.push(table + "_rls_inactive");
    if (state.runtime_grants !== true) failures.push(table + "_runtime_grants_mismatch");
    if (state.rls_enabled !== true) failures.push(table + "_rls_disabled");
    if (state.rls_forced !== true) failures.push(table + "_rls_not_forced");
    if (state.policy_count !== 1) {
      failures.push(table + "_tenant_policy_count_invalid");
    }
    if (state.policies_reference_verified_tenant !== true) {
      failures.push(table + "_tenant_scope_not_verified");
    }
  }

  for (const func of requiredFunctions) {
    if (report.functions?.[func] !== true)
      failures.push(func + "_missing_or_not_callable_as_invoker");
  }
  return failures;
}

function run() {
  let report;
  try {
    report = JSON.parse(readFileSync(0, "utf8").trim());
  } catch {
    console.error("PPP_READONLY_SCHEMA_REPORT=FAIL invalid_json");
    process.exitCode = 1;
    return;
  }
  const failures = validateReadiness(report);
  if (failures.length) {
    console.error("PPP_READONLY_SCHEMA_REPORT=FAIL " + failures.join(","));
    process.exitCode = 1;
    return;
  }
  console.log(
    "PPP_READONLY_SCHEMA_REPORT=PASS tables=" +
      requiredTables.length +
      " functions=" +
      requiredFunctions.length +
      " role_restricted=true",
  );
  console.log("PPP_PRODUCTION_CERTIFICATION=NOT_PROVED external_business_evidence_required=true");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  run();
}
