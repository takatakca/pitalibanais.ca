import { afterEach, describe, expect, it, vi } from "vitest";
import { NDG_LOCATION_ID } from "@/config/locations";
import { checkoutOptions } from "../checkout-options.server";

describe("published checkout options", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("hides both methods when there is no guest receipt key", () => {
    vi.stubEnv("INTERAC_REQUESTS_ENABLED", "true");
    vi.stubEnv("PPP_ORDER_ACCESS_SECRET", "");
    expect(checkoutOptions()).toEqual({ locationId: null, onlineOrdering: false, interac: false });
  });

  it("never advertises card or Interac on partial production settings", () => {
    vi.stubEnv("PPP_ORDER_ACCESS_SECRET", "r".repeat(40));
    vi.stubEnv("CLOVER_ENV", "production");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("INTERAC_REQUESTS_ENABLED", "true");
    expect(checkoutOptions()).toEqual({ locationId: null, onlineOrdering: false, interac: false });
  });

  it("only announces the mapped menu, with Interac opted in separately", () => {
    vi.stubEnv("PPP_ORDER_ACCESS_SECRET", "r".repeat(40));
    vi.stubEnv("CLOVER_ENV", "sandbox");
    vi.stubEnv("CLOVER_MERCHANT_ID", "fixture");
    vi.stubEnv("CLOVER_ECOMM_PRIVATE_KEY", "fixture");
    vi.stubEnv("CLOVER_WEBHOOK_SECRET", "fixture");
    vi.stubEnv("INTERAC_REQUESTS_ENABLED", "false");
    expect(checkoutOptions()).toEqual({
      locationId: NDG_LOCATION_ID,
      onlineOrdering: true,
      interac: false,
    });
    vi.stubEnv("INTERAC_REQUESTS_ENABLED", "true");
    expect(checkoutOptions().interac).toBe(true);
  });
});
