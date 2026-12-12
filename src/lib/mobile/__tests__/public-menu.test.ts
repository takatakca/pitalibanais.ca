import { describe, expect, it } from "vitest";
import { DEFAULT_BRAND_ID, brandDishIds, getBrand } from "@/config/brands";
import { NDG_LOCATION_ID } from "@/config/locations";
import type { CloverInventory } from "@/lib/integration/providers/clover/catalog";
import { publicInventory } from "@/lib/integration/providers/clover/public-inventory";
import { menuRepository } from "@/lib/menu-repository";
import { searchMenu } from "@/lib/search";

describe("public menu boundaries", () => {
  const pita = brandDishIds(getBrand("pitalibanais"));

  it("keeps only referenced categories and options without editing the provider cache", () => {
    const ids = [...pita, "outside-this-brand"];
    const inventory: CloverInventory = {
      source: "fixture",
      generatedAt: "2026-12-10",
      items: ids.map((id) => ({
        id,
        name: id,
        description: null,
        price: 100,
        available: true,
        categoryIds: ["cat-" + id],
        modifierGroupIds: ["group-" + id],
      })),
      categories: ids.map((id) => ({ id: "cat-" + id, name: id, sortOrder: 0 })),
      modifierGroups: ids.map((id) => ({
        id: "group-" + id, name: id, min: 0, max: 1, modifiers: [],
      })),
    };
    const before = JSON.stringify(inventory);
    const view = publicInventory(inventory);
    expect(pita).toHaveLength(18);
    const expected = DEFAULT_BRAND_ID === "ppp" ? ids : pita;
    expect(view.items.map((item) => item.id)).toEqual(expected);
    expect(view.categories.map((category) => category.name)).toEqual(expected);
    expect(view.modifierGroups.map((group) => group.name)).toEqual(expected);
    expect(JSON.stringify(inventory)).toBe(before);
  });

  it("never suggests a category without items at the selected location", () => {
    const locationId = NDG_LOCATION_ID;
    const available = new Set(menuRepository.getCategories(locationId).map((c) => c.id));
    for (const query of ["pita", "shawarma", "pizza", "salade", "burger", "desserts"]) {
      const results = searchMenu(query, { locationId, lang: "fr" });
      for (const c of [...results.categories, ...results.related]) expect(available.has(c.id)).toBe(true);
    }
    expect(searchMenu("pita", { locationId: "loc-saint-leonard", lang: "fr" }).isEmpty).toBe(true);
    expect(searchMenu("pita", { locationId, lang: "fr" }).items.length).toBeGreaterThan(0);
  });
});
