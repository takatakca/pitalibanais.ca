import { canOrder, locationById } from "@/config/locations";

/**
 * PPP has separate storefront selection and catalog-kitchen state. Never send
 * the latter to checkout if it does not represent the selected storefront.
 * Other brands keep their existing order paths.
 */
export function canContinuePPPDirect(
  isPPP: boolean,
  selectedLocationId: string,
  menuLocationId: string | null,
): boolean {
  if (!isPPP) return true;
  const location = locationById(selectedLocationId);
  return Boolean(
    location &&
    location.id === menuLocationId &&
    location.menuScope === "verified" &&
    canOrder(location),
  );
}
