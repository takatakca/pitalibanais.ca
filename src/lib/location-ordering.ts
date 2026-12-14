import { orderingChannels, type OrderingChannelConfig } from "@/config/external-presence";
import type { RestaurantLocation } from "@/config/locations";

export type LocationOrderingChannel = OrderingChannelConfig;

/**
 * Return only marketplace destinations explicitly configured for this
 * restaurant. Brand-wide links must never leak into another storefront.
 */
export function orderingChannelsForLocation(
  location: Pick<RestaurantLocation, "ordering">,
): LocationOrderingChannel[] {
  return orderingChannels.flatMap((channel) => {
    const url =
      channel.id === "uber_eats"
        ? location.ordering.uberEats
        : channel.id === "doordash"
          ? location.ordering.doorDash
          : location.ordering.skip;
    return url ? [{ ...channel, orderingUrl: url }] : [];
  });
}
