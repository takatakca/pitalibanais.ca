import { describe, expect, it } from "vitest";
import { NDG_LOCATION_ID, restaurantLocations } from "@/config/locations";
import { canContinuePPPDirect } from "./ppp-checkout-location";

describe("PPP checkout storefront guard", () => {
  it("permits the verified NDG catalog only when NDG is selected", () => {
    expect(canContinuePPPDirect(true, NDG_LOCATION_ID, NDG_LOCATION_ID)).toBe(true);
    expect(canContinuePPPDirect(true, NDG_LOCATION_ID, null)).toBe(false);
  });

  it("never silently sends an NDG cart to checkout from another storefront", () => {
    for (const location of restaurantLocations.filter((loc) => loc.id !== NDG_LOCATION_ID)) {
      expect(canContinuePPPDirect(true, location.id, NDG_LOCATION_ID)).toBe(false);
      expect(canContinuePPPDirect(true, location.id, location.id)).toBe(false);
    }
  });

  it("fails closed for an unknown stored storefront", () => {
    expect(canContinuePPPDirect(true, "unknown", NDG_LOCATION_ID)).toBe(false);
  });

  it("does not change the existing checkout policy of other brands", () => {
    expect(canContinuePPPDirect(false, "unknown", null)).toBe(true);
  });
});
