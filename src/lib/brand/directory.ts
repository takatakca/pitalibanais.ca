import { listKitchens, type Brand, type KitchenId, type OrderLink } from "@/config/brands";
import { locationBySlug } from "@/config/locations";
import { locationSlug } from "@/lib/location-hours";

export function readKitchen(search: Record<string, unknown>): { cuisine?: KitchenId | undefined } {
  const value = search["cuisine"];
  return {
    cuisine: value === "ndg" || value === "st-leonard" || value === "hochelaga" ? value : undefined,
  };
}

export function kitchenLocation(kitchen: KitchenId) {
  return locationBySlug(locationSlug(kitchen));
}

export function directoryKitchens(site: Brand) {
  const kitchens = listKitchens(site);
  return site.id === "ppp"
    ? kitchens.filter((k) => kitchenLocation(k)?.lifecycleStatus === "open")
    : kitchens;
}

// Public PPP listings verified on 2026-12-10. Preserve the source records for
// other hosts and recheck the merchant pages before restoring a destination.
function directoryLinks(kitchen: KitchenId, links: OrderLink[]): OrderLink[] {
  return links.flatMap((link): OrderLink[] => {
    if (link.platform === "doordash" && ["34525477", "32501399"].includes(link.store)) return []; // Both storefronts explicitly say the restaurant is inactive.
    if (link.platform !== "ubereats") return [link];
    // Pizza Algérie's page points to Jean-Talon Est. Do not send NDG orders there.
    if (kitchen === "ndg" && link.uuid === "baa21fb9-e843-4667-895e-1fe7d3dbb0ce") return [];
    if (kitchen === "st-leonard") {
      const slug = saintLeonardSlugs.get(link.uuid);
      if (slug) return [{ ...link, slug }];
    }
    return [link];
  });
}

// Actual redirect targets on Uber Eats in both French and English.
const saintLeonardSlugs = new Map([
  ["7656b055-48d1-5f46-a6a7-2a0d23668c0b", "bin-molle-%26-bin-dure-saint-leonard"],
  ["d4e00c50-971f-5eb4-afa2-d48231f98a48", "gateaux-montreal-saint-leonard"],
  ["8c0a69ee-1667-5aa7-a8e6-7fdb707095da", "nutri-shake-saint-leonard"],
]);

/** Narrow the list before resolving marketplace links, order buttons or structured data. */
export function directoryBrand(site: Brand, brand: Brand, selected?: KitchenId): Brand {
  if (site.id !== "ppp") return brand;
  const options = directoryKitchens(site);
  return {
    ...brand,
    kitchens: brand.kitchens
      .filter(({ kitchen }) => options.includes(kitchen) && (!selected || kitchen === selected))
      .map((entry) => ({ ...entry, orderLinks: directoryLinks(entry.kitchen, entry.orderLinks) })),
  };
}
