import { canOrder, NDG_LOCATION_ID, locationById } from "@/config/locations";
import { cloverCheckoutConfigured } from "@/lib/integration/providers/clover/config.server";
import { interacRequestsEnabled } from "@/lib/payments/interac-config.server";
import { orderAccessConfigured } from "@/lib/security/order-access.server";

/** The only published menu is NDG. Never treat a kitchen address as a merchant mapping. */
export function checkoutOptions() {
  const location = locationById(NDG_LOCATION_ID);
  const onlineOrdering = Boolean(
    location &&
    canOrder(location) &&
    orderAccessConfigured() &&
    cloverCheckoutConfigured(location.id),
  );
  return {
    locationId: onlineOrdering ? NDG_LOCATION_ID : null,
    onlineOrdering,
    interac: onlineOrdering && interacRequestsEnabled(),
  };
}
