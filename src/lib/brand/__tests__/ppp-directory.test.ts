import { describe, expect, it } from "vitest";
import { BRANDS, brandPageUrl, canOrderDirectly, getBrand } from "@/config/brands";
import { canOrder, restaurantLocations } from "@/config/locations";
import { locationHoursSchema, locationHoursText } from "@/lib/location-hours";
import {
  directoryBrand,
  directoryKitchens,
  kitchenLocation,
  readKitchen,
} from "@/lib/brand/directory";
import { hubLlmsTxt } from "@/lib/brand/facts";
import { brandJsonLd } from "@/lib/brand/schema";

const ppp = getBrand("ppp");
const ndg = kitchenLocation("ndg")!;
const stl = kitchenLocation("st-leonard")!;
describe("PPP directory and store status", () => {
  it("reports the regular overnight schedule separately from merchant availability", () => {
    expect(locationHoursText(ndg, "fr")).toBe("Tous les jours, de 16 h à 3 h le lendemain");
    expect(locationHoursText(stl, "en")).toBe("Every day, 11:00 AM to 11:00 PM");
    expect(locationHoursText(ndg, "es")).toBe("Todos los días, de 16:00 a 03:00 del día siguiente");
    expect(locationHoursSchema(stl)?.[0]?.dayOfWeek).toHaveLength(7);
    expect(locationHoursSchema(ndg)?.[0]).toMatchObject({ opens: "16:00", closes: "03:00" });
    for (const location of restaurantLocations.filter((l) => l.lifecycleStatus !== "open")) {
      expect(locationHoursSchema(location)).toBeUndefined();
      expect(locationHoursText(location, "fr")).toBeNull();
    }
  });
  it("keeps the inactive Saint-Léonard storefront out of ordering links without substituting NDG", () => {
    expect(canOrder(ndg)).toBe(true);
    expect(ndg.ordering.doorDash).toContain("28040070");
    expect(stl.lifecycleStatus).toBe("open");
    expect(canOrder(stl)).toBe(false);
    expect(stl.ordering.doorDash).toBeNull();
    expect(stl.legacy).toEqual({});
    expect(JSON.stringify(stl)).not.toContain("33598081");
    expect(stl.phone).not.toBeNull();
  });
  it("filters by open kitchen and leaves the other brand sites unchanged", () => {
    expect(directoryKitchens(ppp)).toEqual(["ndg", "st-leonard"]);
    expect(readKitchen({ cuisine: "unknown" }).cuisine).toBeUndefined();
    expect(readKitchen({ cuisine: "hochelaga" }).cuisine).toBe("hochelaga");
    expect(kitchenLocation("hochelaga")?.lifecycleStatus).toBe("temporarily_closed");
    expect(directoryBrand(ppp, getBrand("popoulet"), "ndg").kitchens).toEqual([]);
    for (const brand of BRANDS) {
      const selection = directoryBrand(ppp, brand, "st-leonard");
      expect(canOrderDirectly(selection)).toBe(false);
      expect(selection.kitchens.every((k) => k.kitchen === "st-leonard")).toBe(true);
      expect(JSON.stringify(brandJsonLd(selection))).not.toMatch(
        /online-ordering\/6280|Sainte-Catherine E|Somerled/,
      );
      expect(directoryBrand(getBrand("pipita"), brand)).toBe(brand);
    }
  });
  it("uses working local listings in the directory and the PPP text index", () => {
    const hub = hubLlmsTxt();
    expect(hub).not.toMatch(/Hochelaga|33598081|Sainte-Catherine E/i);
    for (const id of [
      "dejeuner",
      "mythos",
      "pizzaalgerie",
      "inntime",
      "pouletpoulet",
      "placeafrique",
      "pitalibanais",
    ] as const) {
      const url = "https://pppmtl.com/marques/" + id;
      expect(brandPageUrl(getBrand(id))).toBe(url);
      expect(hub).toContain(url);
    }
  });
});
