import { describe, expect, it } from "vitest";
import { confirmedCentres, pendingCentresCount } from "@/config/locations-72";

describe("locations-72 (72 emplacements centres d'achat)", () => {
  it("expose 67 emplacements confirmés avec adresse, 5 pending masqués", () => {
    expect(confirmedCentres).toHaveLength(67);
    expect(pendingCentresCount).toBe(5);
    for (const c of confirmedCentres) {
      expect(c.address.length).toBeGreaterThan(0);
      expect(c.city.length).toBeGreaterThan(0);
      expect(c.postalCode.length).toBeGreaterThan(0);
    }
  });
});
