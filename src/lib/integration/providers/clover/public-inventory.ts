import { DEFAULT_BRAND_ID, brandDishIds, getBrand } from "@/config/brands";
import type { CloverInventory } from "./catalog";

/** Project the shared provider cache into the active site's public catalog without changing it. */
export function publicInventory(inventory: CloverInventory): CloverInventory {
  if (DEFAULT_BRAND_ID === "ppp") return inventory;
  const allowed = new Set(brandDishIds(getBrand(DEFAULT_BRAND_ID)));
  const items = inventory.items.filter((item) => allowed.has(item.id));
  const categories = new Set(items.flatMap((item) => item.categoryIds));
  const groups = new Set(items.flatMap((item) => item.modifierGroupIds));
  return {
    ...inventory,
    items,
    categories: inventory.categories.filter((c) => categories.has(c.id)),
    modifierGroups: inventory.modifierGroups.filter((g) => groups.has(g.id)),
  };
}
