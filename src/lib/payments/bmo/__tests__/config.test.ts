import { afterEach, describe, expect, it, vi } from "vitest";
import { bmoConfigured, bmoMissing, bmoSettings } from "../config.server";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Pita Libanais BMO creditor identity", () => {
  it("requires an explicitly verified creditor name in production", () => {
    vi.stubEnv("BMO_ENV", "production");
    vi.stubEnv("BMO_CREDITOR_NAME", "");

    expect(bmoSettings().creditorName).toBe("");
    expect(bmoMissing()).toContain("BMO_CREDITOR_NAME");
    expect(bmoConfigured()).toBe(false);

    vi.stubEnv("BMO_CREDITOR_NAME", "Approved Legal Creditor");
    expect(bmoSettings().creditorName).toBe("Approved Legal Creditor");
    expect(bmoMissing()).not.toContain("BMO_CREDITOR_NAME");
  });

  it("keeps a display-name fallback only for sandbox tests", () => {
    vi.stubEnv("BMO_ENV", "sandbox");
    vi.stubEnv("BMO_CREDITOR_NAME", "");

    expect(bmoSettings().creditorName).toBe("Pita Libanais");
    expect(bmoMissing()).not.toContain("BMO_CREDITOR_NAME");
  });
});
