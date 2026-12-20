/**
 * Real PostgreSQL coverage for the runtime deep-health catalog probe.
 * CI connects as the same limited role shape expected in production.
 */
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closePppDatabaseForTests, pppDatabasePool } from "../database.server";
import {
  probeProductionDatabaseReadiness,
  resetProductionDatabaseReadinessForTests,
} from "../production-readiness.server";

const databaseUrl = process.env["PPP_TEST_DATABASE_URL"];

describe.skipIf(!databaseUrl)("production database readiness (real PostgreSQL)", () => {
  beforeEach(() => {
    vi.stubEnv("DATABASE_URL", databaseUrl!);
    resetProductionDatabaseReadinessForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetProductionDatabaseReadinessForTests();
  });

  afterAll(async () => {
    await closePppDatabaseForTests();
  });

  it("passes the catalog-only readiness checks as the limited CI role", async () => {
    const result = await probeProductionDatabaseReadiness(await pppDatabasePool());

    expect(result).toEqual({
      configured: true,
      connected: true,
      roleRestricted: true,
      privilegesReady: true,
      schemaReady: true,
      tablesReady: true,
      functionsReady: true,
      ready: true,
      reason: "ok",
    });
  });
});
