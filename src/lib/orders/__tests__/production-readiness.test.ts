import { describe, expect, it, vi } from "vitest";
import { probeProductionDatabaseReadiness } from "../production-readiness.server";
import type { PppSqlClient, PppSqlPool, PppSqlResult } from "../postgres-transactions.server";

function fakePool(row?: Record<string, unknown>, failCatalog = false) {
  const statements: string[] = [];
  let released = false;
  const client: PppSqlClient = {
    async query<Row = Record<string, unknown>>(statement: string): Promise<PppSqlResult<Row>> {
      statements.push(statement);
      if (failCatalog && statement.includes("expected_tables"))
        throw new Error("catalog unavailable");
      if (statement.includes("expected_tables")) {
        return { rows: (row ? [row] : []) as Row[] };
      }
      return { rows: [] };
    },
    release() {
      released = true;
    },
  };
  const pool: PppSqlPool = { connect: vi.fn(async () => client) };
  return { pool, statements, released: () => released };
}

describe("production database readiness", () => {
  it("returns ready only when the restricted runtime catalog checks all pass", async () => {
    const fixture = fakePool({
      schema_present: true,
      role_restricted: true,
      privileges_ready: true,
      tables_ready: true,
      functions_ready: true,
    });

    await expect(probeProductionDatabaseReadiness(fixture.pool)).resolves.toEqual({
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

    expect(fixture.statements[0]).toBe("BEGIN TRANSACTION READ ONLY");
    expect(fixture.statements).toContain("SET LOCAL statement_timeout = '10s'");
    expect(fixture.statements).toContain("SET LOCAL lock_timeout = '2s'");
    expect(fixture.statements.at(-1)).toBe("COMMIT");
    expect(fixture.statements.join("\n")).toContain("pg_catalog.pg_policies");
    expect(fixture.statements.join("\n")).not.toMatch(
      /FROM\s+ppp\.(orders|inbound_webhooks|fulfillment_outbox)/i,
    );
    expect(fixture.released()).toBe(true);
  });

  it("fails closed, rolls back and exposes no database error details", async () => {
    const fixture = fakePool(undefined, true);
    const result = await probeProductionDatabaseReadiness(fixture.pool);

    expect(result).toMatchObject({
      configured: true,
      connected: true,
      ready: false,
      reason: "query_failed",
    });
    expect(fixture.statements).toContain("ROLLBACK");
    expect(fixture.released()).toBe(true);
    expect(JSON.stringify(result)).not.toContain("catalog unavailable");
  });

  it("does not certify a partial catalog", async () => {
    const fixture = fakePool({
      schema_present: true,
      role_restricted: true,
      privileges_ready: true,
      tables_ready: false,
      functions_ready: true,
    });
    const result = await probeProductionDatabaseReadiness(fixture.pool);
    expect(result.ready).toBe(false);
    expect(result.reason).toBe("query_failed");
  });
});
