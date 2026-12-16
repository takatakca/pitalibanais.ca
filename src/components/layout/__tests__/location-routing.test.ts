import { describe, expect, it } from "vitest";
import {
  canOrder,
  dailyHours,
  locationBySlug,
  locationHoursText,
  NDG_LOCATION_ID,
  restaurantLocations,
  resolveStoreSelection,
} from "@/config/locations";
import { menuRepository } from "@/lib/menu-repository";

const ndg = locationBySlug("ndg")!;
const leonard = locationBySlug("saint-leonard")!;
const menus = menuRepository.getLocations();

describe("Pita Libanais storefront selection", () => {
  it("only routes stores with a published menu to online ordering", () => {
    expect(restaurantLocations.filter(canOrder).map((r) => r.id)).toEqual(menus.map((r) => r.id));
    expect(canOrder({ ...ndg, menuScope: "not-published" })).toBe(false);
    expect(canOrder({ ...ndg, lifecycleStatus: "closed" })).toBe(false);
    expect(canOrder({ ...ndg, ordering: { ...ndg.ordering, direct: false } })).toBe(false);
    expect(leonard.lifecycleStatus).toBe("open");
    expect(leonard.phone?.e164).toBe("+14509994999");
    expect(leonard.google.directionsUrl).toContain("5839");
  });

  it("never sends a saved Saint-Léonard selection to the previous NDG cart", () => {
    const restored = resolveStoreSelection(leonard.id, NDG_LOCATION_ID, menus);
    expect(restored).toEqual({ selectedLocationId: leonard.id, locationId: null });
    expect(resolveStoreSelection(restored.selectedLocationId, restored.locationId, menus)).toEqual(
      restored,
    );
    expect(resolveStoreSelection(undefined, leonard.id, menus)).toEqual(restored);
    expect(resolveStoreSelection("removed", NDG_LOCATION_ID, menus).locationId).toBeNull();
    expect(resolveStoreSelection(ndg.id, null, []).locationId).toBeNull();
    expect(resolveStoreSelection(ndg.id, restored.locationId, menus)).toEqual({
      selectedLocationId: ndg.id,
      locationId: ndg.id,
    });
  });

  it.each([ndg, leonard])("uses the complete weekly record for $slug", (loc) => {
    expect(dailyHours(loc)).toEqual({ opens: "11:00", closes: "23:00" });
    expect(locationHoursText(loc, "fr")).toBe("Tous les jours de 11 h à 23 h");
    expect(locationHoursText(loc, "en")).toBe("Daily from 11:00 AM to 11:00 PM");
    expect(locationHoursText(loc, "es")).toBe("Todos los días de 11:00 a 23:00");
    expect(dailyHours({ ...loc, openingHours: { ...loc.openingHours, sunday: [] } })).toBeNull();
  });
});
