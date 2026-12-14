import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateReadiness,
  requiredTables,
  requiredFunctions,
} from "./check-ppp-readonly-readiness.mjs";

function healthyReport() {
  return {
    probe: "ppp_catalog_readiness_v2",
    schema_present: true,
    role: {
      connected_as_expected: true,
      schema_usage: true,
      sequence_usage: true,
      present: true,
      can_login: true,
      no_superuser: true,
      no_bypassrls: true,
    },
    tables: Object.fromEntries(
      requiredTables.map((name) => [
        name,
        {
          present: true,
          rls_active: true,
          runtime_grants: true,
          rls_enabled: true,
          rls_forced: true,
          policy_count: 1,
          policies_reference_verified_tenant: true,
        },
      ]),
    ),
    functions: Object.fromEntries(requiredFunctions.map((name) => [name, true])),
    not_verified: ["backup_and_restore", "signed_webhook_delivery_and_replay"],
  };
}

test("accepts all catalog/RLS/function checks but not business certification", () => {
  assert.deepEqual(validateReadiness(healthyReport()), []);
});

test("rejects missing schema or role and BYPASSRLS privileges", () => {
  const bad = healthyReport();
  bad.schema_present = false;
  bad.role.no_bypassrls = false;
  assert.ok(validateReadiness(bad).includes("schema_missing"));
  assert.ok(validateReadiness(bad).includes("runtime_role_bypassrls_or_unknown"));
});

test("rejects missing forced RLS or tenant policy", () => {
  const bad = healthyReport();
  bad.tables.orders.rls_forced = false;
  bad.tables.fulfillment_outbox.policy_count = 0;
  bad.tables.integration_tokens.policies_reference_verified_tenant = false;
  assert.ok(validateReadiness(bad).includes("orders_rls_not_forced"));
  assert.ok(validateReadiness(bad).includes("fulfillment_outbox_tenant_policy_count_invalid"));
  assert.ok(validateReadiness(bad).includes("integration_tokens_tenant_scope_not_verified"));
});

test("rejects absent functions and incomplete reports", () => {
  const bad = healthyReport();
  bad.functions.record_verified_clover_payment = false;
  assert.ok(
    validateReadiness(bad).includes(
      "record_verified_clover_payment_missing_or_not_callable_as_invoker",
    ),
  );
  assert.deepEqual(validateReadiness({}), ["invalid_probe"]);
  assert.deepEqual(validateReadiness(null), ["invalid_probe"]);
});

test("rejects a different connected role or missing effective usage", () => {
  for (const field of ["connected_as_expected", "schema_usage", "sequence_usage"]) {
    const bad = healthyReport();
    bad.role[field] = false;
    assert.equal(validateReadiness(bad).length, 1);
    delete bad.role[field];
    assert.equal(validateReadiness(bad).length, 1);
  }
});

test("requires active RLS, one matching policy and the transaction grants", () => {
  const bad = healthyReport();
  bad.tables.orders.policy_count = 2;
  bad.tables.inbound_webhooks.rls_active = false;
  bad.tables.integration_tokens.runtime_grants = false;
  assert.deepEqual(validateReadiness(bad), [
    "orders_tenant_policy_count_invalid",
    "inbound_webhooks_rls_inactive",
    "integration_tokens_runtime_grants_mismatch",
  ]);
});

test("older catalog reports cannot establish current session checks", () => {
  assert.deepEqual(validateReadiness({ ...healthyReport(), probe: "ppp_catalog_readiness_v1" }), [
    "invalid_probe",
  ]);
});
