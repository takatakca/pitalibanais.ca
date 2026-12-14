import { describe, expect, it } from "vitest";
import { canOrder, restaurantLocations } from "@/config/locations";
import { orderingChannelsForLocation } from "@/lib/location-ordering";

describe("orderingChannelsForLocation", () => {
  it("returns only the marketplace links configured for NDG", () => {
    const ndg = restaurantLocations.find((location) => location.id === "loc-ndg-somerled")!;
    expect(canOrder(ndg)).toBe(true);
    expect(orderingChannelsForLocation(ndg).map((channel) => channel.id)).toEqual([
      "uber_eats",
      "doordash",
      "skip",
    ]);
  });

  it("uses only Saint-Léonard's verified Uber Eats storefront and no NDG links", () => {
    const saintLeonard = restaurantLocations.find(
      (location) => location.id === "loc-saint-leonard",
    )!;
    expect(canOrder(saintLeonard)).toBe(false);
    expect(orderingChannelsForLocation(saintLeonard).map((channel) => channel.id)).toEqual([
      "uber_eats",
    ]);
    expect(orderingChannelsForLocation(saintLeonard)[0]?.orderingUrl).toBe(
      "https://www.ubereats.com/ca/store/ppp-pizzeria-saint-leonard/Yn0J8I-0V_KOwWpxmErSZw",
    );
  });
});
