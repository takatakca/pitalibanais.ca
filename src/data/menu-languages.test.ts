import { describe, expect, it } from "vitest";
import { categories, menuItems } from "@/data/menu";
import { generatedItems } from "@/data/catalog.generated";
import { withClover } from "@/data/clover/overlay";
import { localizedDescription, localizedName } from "@/lib/search";
import { groupRule, selectionSummary } from "@/lib/modifiers";
import { mobileCatalog } from "@/lib/mobile/mobile-api.server";
import copy from "./menu-copy.json";
import { poutineTranslations } from "./clover/poutine-copy";

describe("PPP menu in French, English and Spanish", () => {
  const available = menuItems.filter((item) => item.isAvailable);
  it("covers the current inventory once, including the existing poutine translations", () => {
    const ids = [...Object.keys(copy.items), ...poutineTranslations.keys()];
    const translated = new Set(ids);
    expect(translated.size).toBe(ids.length);
    // Keep existing copy for mapped items that temporarily leave the public feed.
    // Every available item still needs copy, and every translation must have a site item.
    const covered = menuItems.filter(
      (item) => item.cloverItemId && translated.has(item.cloverItemId),
    );
    expect(new Set(covered.map((item) => item.cloverItemId))).toEqual(translated);
    for (const item of available) expect(translated, item.id).toContain(item.cloverItemId);
    expect(new Set(categories.map((c) => c.id))).toEqual(new Set(Object.keys(copy.categories)));
    for (const row of [...covered, ...categories]) {
      expect(row.nameEs?.trim()).toBeTruthy();
      expect(row.descriptionEs?.trim()).toBeTruthy();
      expect(localizedName(row, "es")).toBe(row.nameEs);
      expect(localizedDescription(row, "es")).toBe(row.descriptionEs);
      expect(row.descriptionEn).not.toMatch(/built with|priced by the kitchen/i);
    }
  });
  it("changes no product, selection constraint, option order or price", () => {
    const sources = new Map(generatedItems.map((i) => [i.id, withClover(i)]));
    for (const item of available) {
      const before = sources.get(item.id)!;
      const { modifierGroups, descriptionEn, nameEs, descriptionEs, ...original } = before;
      expect(item).toMatchObject(original);
      expect(item.descriptionEn.trim()).toBeTruthy();
      if (descriptionEs) expect(item.descriptionEn).toBe(descriptionEn);
      if (nameEs) expect(item.nameEs).toBe(nameEs);
      if (descriptionEs) expect(item.descriptionEs).toBe(descriptionEs);
      const stable = (list: typeof modifierGroups) =>
        list.map((g) => [
          g.id,
          g.labelFr,
          g.required,
          g.min,
          g.max,
          g.choices.map((c) => [c.id, c.labelFr, c.priceDelta]),
        ]);
      expect(stable(item.modifierGroups ?? [])).toEqual(stable(modifierGroups));
      expect(
        item.modifierGroups?.every(
          (g) => g.labelEs && g.labelEn && g.choices.every((c) => c.labelEn && c.labelEs),
        ),
      ).toBe(true);
    }
  });
  it("localizes cart selections, optional limits and mobile menu fields", () => {
    const group = available.find((i) => i.id === "poutine-steak")!.modifierGroups![0]!;
    const choice = group.choices[0]!;
    const picked = { [group.id]: choice.id };
    expect(selectionSummary([group], picked, "es")).toEqual([
      `${group.labelEs}: ${choice.labelEs}`,
    ]);
    expect(selectionSummary([group], picked, "fr")).toEqual([
      `${group.labelFr}: ${choice.labelFr}`,
    ]);
    expect(groupRule({ ...group, min: 1, max: 2 }, "es")).toBe("Elige de 1 a 2");
    expect(groupRule({ ...group, min: 0, max: 2 }, "es")).toBe("Opcional · hasta 2");
    const api = mobileCatalog("https://pppmtl.com", { onlineOrdering: false, interac: false });
    expect(api.items.every((i) => i.name.es && i.description.es)).toBe(true);
    expect(api.categories.every((c) => c.name.es && c.description.es)).toBe(true);
    for (const n of [6, 7, 8]) {
      const row = api.items.find((i) => i.id.startsWith(`combo-${n}-`))!;
      expect(row.description.es).toMatch(/Pepsi/);
      expect(row.description.es).not.toMatch(/papas fritas/);
    }
  });
});
