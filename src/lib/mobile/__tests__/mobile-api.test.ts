import { describe, expect, it } from "vitest";
import { NDG_LOCATION_ID } from "@/config/locations";
import { DEFAULT_BRAND_ID, brandDishIds, getBrand } from "@/config/brands";
import {
  deviceScope,
  mobileCatalog,
  parseReceipts,
  receiptAllows,
} from "@/lib/mobile/mobile-api.server";
import { signOrderGrant, verifyOrderGrant } from "@/lib/security/order-access.server";
import { appReturnUrls } from "@/lib/integration/providers/clover/orders";

const KEY = "k".repeat(40);
const OTHER = "o".repeat(40);

describe("MontrealHub app catalog", () => {
  const catalog = mobileCatalog("https://pitalibanais.ca", {
    locationId: NDG_LOCATION_ID,
    onlineOrdering: true,
    interac: false,
  });

  it("lists the real menu with absolute photo links", () => {
    if (DEFAULT_BRAND_ID === "ppp") expect(catalog.items.length).toBeGreaterThan(100);
    else expect(catalog.items).toHaveLength(brandDishIds(getBrand(DEFAULT_BRAND_ID)).length);
    for (const item of catalog.items) {
      expect(item.image.startsWith("https://pitalibanais.ca/")).toBe(true);
      expect(item.name.fr.length).toBeGreaterThan(0);
    }
    expect(catalog.categories.every((c) => c.count > 0)).toBe(true);
  });

  it("shows only restaurants served by this catalog, with rails pointing to menu items", () => {
    expect(catalog.brands[0]?.id).toBe(DEFAULT_BRAND_ID);
    if (DEFAULT_BRAND_ID === "ppp") expect(catalog.brands.length).toBe(17);
    else {
      expect(catalog.brands).toHaveLength(1);
      expect(catalog.kitchens.map((k) => k.id)).toEqual(getBrand(DEFAULT_BRAND_ID).kitchens.map((k) => k.kitchen));
    }
    const ids = new Set(catalog.items.map((i) => i.id));
    for (const brand of catalog.brands) {
      for (const rail of brand.rails) for (const id of rail.itemIds) expect(ids.has(id)).toBe(true);
      if (brand.id !== "ppp") expect(brand.markSvg).toContain("<svg");
    }
  });

  it("uses the Pita artwork without assigning it to another brand", () => {
    const logo = "https://pitalibanais.ca/brand/pita-libanais.webp";
    expect(catalog.brands.filter((b) => b.logo === logo).map((b) => b.id)).toEqual(["pitalibanais"]);
  });

  it("returns the approved kitchen hours in the Pita Libanais app", () => {
    if (DEFAULT_BRAND_ID === "pitalibanais") {
      expect(catalog.kitchens.map((k) => k.hours)).toEqual([
        { opens: "11:00", closes: "23:00" },
        { opens: "11:00", closes: "23:00" },
      ]);
    }
  });

  it("never exposes a credential or a Clover merchant id", () => {
    const text = JSON.stringify(catalog);
    expect(text).not.toMatch(/token|secret|merchant/i);
  });

  it("ties every advertised delivery location to the active checkout store", () => {
    expect(catalog.checkout.locationId).toBe(NDG_LOCATION_ID);
    expect(catalog.checkout.deliveryLocationSlugs).toEqual(["ndg"]);
    expect(catalog.locations.filter((l) => l.delivery)).toMatchObject([
      { id: NDG_LOCATION_ID, slug: "ndg" },
    ]);
  });

  it.each([null, "loc-saint-leonard", "unknown"])(
    "keeps the menu readable but disables checkout for %s despite stale flags",
    (locationId) => {
      const view = mobileCatalog("https://pitalibanais.ca", {
        locationId,
        onlineOrdering: true,
        interac: true,
      });
      expect(view.checkout).toMatchObject({
        locationId: null,
        onlineOrdering: false,
        card: false,
        interac: false,
        deliveryLocationSlugs: [],
        deliveryAreas: [],
      });
      expect(view.locations.every((l) => !l.delivery)).toBe(true);
      expect(view.items.length).toBe(catalog.items.length);
      expect(view.items.every((i) => !i.orderable)).toBe(true);
    },
  );

  it("turns Interac off when online ordering is off", () => {
    const off = mobileCatalog("https://pitalibanais.ca", {
      locationId: NDG_LOCATION_ID,
      onlineOrdering: false,
      interac: true,
    });
    expect(off.checkout.interac).toBe(false);
    expect(off.checkout.card).toBe(false);
    expect(off.items.length).toBe(catalog.items.length);
    expect(off.items.every((i) => !i.orderable)).toBe(true);
    expect(catalog.items.some((i) => i.orderable)).toBe(true);
  });
});

describe("MontrealHub app receipts", () => {
  it("accepts only a random 64-hex device id", () => {
    expect(deviceScope("a".repeat(64))).toBe(`app:${"a".repeat(64)}`);
    expect(deviceScope("short")).toBeNull();
    expect(deviceScope(null)).toBeNull();
  });

  it("reads an order only with a token signed for that order", () => {
    const token = signOrderGrant(["ord_abc12345"], KEY);
    expect(receiptAllows({ id: "ord_abc12345", token }, KEY, verifyOrderGrant)).toBe(true);
    expect(receiptAllows({ id: "ord_other9999", token }, KEY, verifyOrderGrant)).toBe(false);
    expect(receiptAllows({ id: "ord_abc12345", token }, OTHER, verifyOrderGrant)).toBe(false);
    expect(receiptAllows({ id: "ord_abc12345", token }, null, verifyOrderGrant)).toBe(false);
    const tampered = token.replace(/.$/, (c) => (c === "a" ? "b" : "a"));
    expect(receiptAllows({ id: "ord_abc12345", token: tampered }, KEY, verifyOrderGrant)).toBe(
      false,
    );
  });

  it("drops malformed receipt lists", () => {
    expect(parseReceipts(null)).toEqual([]);
    expect(parseReceipts({ orders: "x" })).toEqual([]);
    expect(
      parseReceipts({
        orders: [
          { id: "bad", token: "t" },
          { id: "ord_abc12345", token: "t" },
        ],
      }),
    ).toEqual([{ id: "ord_abc12345", token: "t" }]);
    expect(
      parseReceipts({ orders: Array(100).fill({ id: "ord_abc12345", token: "t" }) }),
    ).toHaveLength(30);
  });

  it("sends app payments back to the app page, never to the web receipt", () => {
    const urls = appReturnUrls("https://pitalibanais.ca", "ord_abc12345");
    expect(urls.success).toBe("https://pitalibanais.ca/app-return.html?order=ord_abc12345&paid=1");
    expect(urls.cancel).toContain("payment=cancelled");
  });
});
