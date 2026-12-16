import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { locationById, NDG_LOCATION_ID } from "@/config/locations";
import { validateOrder, type CheckoutRequest } from "../order-service";

// An empty basket exercises store validation without creating or submitting an order.
const request: CheckoutRequest = {
  locationId: NDG_LOCATION_ID,
  orderType: "PICKUP",
  lines: [],
  customer: {
    customerId: null,
    takatakCustomerId: null,
    name: "Fixture",
    phone: "5145550100",
    email: null,
    isGuest: true,
  },
  deliveryAddress: null,
  notes: "",
};

describe("store availability on the shared web and mobile validation path", () => {
  const ndg = locationById(NDG_LOCATION_ID)!;
  const original = { ...ndg };
  const codes = (locationId = NDG_LOCATION_ID) =>
    validateOrder({ ...request, locationId }).errors.map((e) => e.code);

  beforeEach(() => {
    vi.stubEnv("CLOVER_ENV", "sandbox");
    vi.stubEnv("CLOVER_MERCHANT_ID", "fixture");
    vi.stubEnv("CLOVER_ECOMM_PRIVATE_KEY", "fixture");
    vi.stubEnv("CLOVER_WEBHOOK_SECRET", "fixture");
  });

  afterEach(() => {
    Object.assign(ndg, original);
    vi.unstubAllEnvs();
  });

  it("distinguishes a mapped menu from a phone-only or unknown location", () => {
    expect(codes()).toEqual(["empty_cart"]);
    expect(codes("loc-saint-leonard")[0]).toBe("location_not_mapped");
    expect(codes("unknown")[0]).toBe("no_location");
  });

  it("rejects an unpublished menu even if the provider is configured", () => {
    ndg.menuScope = "not-published";
    expect(codes()[0]).toBe("location_not_mapped");
  });

  it("rejects disabled direct ordering even if the provider is configured", () => {
    ndg.ordering = { ...ndg.ordering, direct: false };
    expect(codes()[0]).toBe("location_not_mapped");
  });

  it("rejects a temporary closure without misreporting a missing provider", () => {
    ndg.lifecycleStatus = "temporarily_closed";
    expect(codes()[0]).toBe("location_closed");
  });
});
