import { describe, expect, it } from "vitest";
import { menuItems } from "@/data/menu";
import { localizedDescription, localizedName } from "@/lib/search";
import { cloverItemForSite } from "./overlay";
import { poutineTranslations } from "./poutine-copy";

describe("Poutine menu translations", () => {
  const poutines = menuItems.filter((item) => item.id.startsWith("poutine-"));
  it("keeps every Clover price and French description while providing English and Spanish copy", () => {
    expect(poutines).toHaveLength(10);
    expect(new Set(poutines.map((i) => i.cloverItemId))).toEqual(
      new Set(poutineTranslations.keys()),
    );
    for (const item of poutines) {
      const clover = cloverItemForSite(item.id)!;
      expect(item.price).toBe(clover.price / 100);
      expect(localizedDescription(item, "fr")).toBe(clover.description);
      expect(localizedDescription(item, "en")).toMatch(/cheese curds/i);
      expect(localizedDescription(item, "en")).not.toMatch(/choose mini|built with/i);
      expect(localizedDescription(item, "es")).toMatch(/queso en grano/i);
      expect(localizedName(item, "es")).toBe(item.nameEs);
    }
  });
  it("keeps steak and bacon separate even when their prices match", () => {
    const steak = poutines.find((i) => i.id === "poutine-steak")!;
    const bacon = poutines.find((i) => i.id === "poutine-bacon")!;
    expect(steak.cloverItemId).toBe("AA5T55NBBQSCM");
    expect(steak.descriptionEn).toMatch(/steak/i);
    expect(steak.descriptionEs).toMatch(/bistec/i);
    expect([steak.descriptionFr, steak.descriptionEn, steak.descriptionEs].join(" ")).not.toMatch(
      /bacon|tocino/i,
    );
    expect(bacon.descriptionEn).toMatch(/bacon/i);
    expect(bacon.descriptionEs).toMatch(/tocino/i);
  });
});
