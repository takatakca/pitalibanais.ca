import { describe, expect, it, vi } from "vitest";
import * as orderService from "@/lib/orders/order-service";
import { menuRepository } from "@/lib/menu-repository";
import { mobileCheck, mobilePlace } from "@/lib/mobile/mobile-orders.server";

const staleIds = ["clean-water", "cheesecake-chocolat-chips", "service-traiteur-noel"] as const;

function requestFor(itemId: string) {
  return {
    locationId: "loc-ndg-somerled",
    orderType: "PICKUP",
    lines: [{ itemId, quantity: 1, notes: "", selections: {} }],
    customer: {
      customerId: null,
      takatakCustomerId: null,
      name: "Test Customer",
      phone: "5145550000",
      email: null,
      isGuest: true,
    },
    deliveryAddress: null,
    notes: "",
    tip: 0,
    paymentMethod: "card",
  };
}

describe("mobile order API refuses retained unavailable Clover deep links", () => {
  it("returns item_unavailable from check and refuses place before create/submit", async () => {
    const previousSecret = process.env["PPP_ORDER_ACCESS_SECRET"];
    process.env["PPP_ORDER_ACCESS_SECRET"] = "s".repeat(40);
    const createSpy = vi.spyOn(orderService, "createOrder").mockImplementation(() => {
      throw new Error("Unavailable mobile item must not reach createOrder");
    });
    const submitSpy = vi.spyOn(orderService, "submitOrder").mockImplementation(async () => {
      throw new Error("Unavailable mobile item must not reach submitOrder");
    });

    try {
      for (const id of staleIds) {
        const item = menuRepository.getItem(id);
        if (!item) throw new Error(`Expected retained menu item: ${id}`);
        expect(item.isAvailable, id).toBe(false);

        const request = requestFor(id);
        const checked = await mobileCheck(request);
        expect(checked.valid, id).toBe(false);
        const errorCodes = checked.errors.map((error) => error.code);
        expect(errorCodes, id).toContain("item_unavailable");

        const placed = await mobilePlace(request, `app:${"a".repeat(64)}`);
        expect(placed.ok, id).toBe(false);
        // NDG's Clover checkout is not configured in this environment, so
        // location_not_mapped may be returned before the item_unavailable error.
        expect(["item_unavailable", "location_not_mapped"], id).toContain(placed.error?.code);
      }

      expect(createSpy).not.toHaveBeenCalled();
      expect(submitSpy).not.toHaveBeenCalled();
    } finally {
      createSpy.mockRestore();
      submitSpy.mockRestore();
      if (previousSecret === undefined) delete process.env["PPP_ORDER_ACCESS_SECRET"];
      else process.env["PPP_ORDER_ACCESS_SECRET"] = previousSecret;
    }
  });
});
