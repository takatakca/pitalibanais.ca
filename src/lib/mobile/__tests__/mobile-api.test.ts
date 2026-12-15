import { describe, expect, it } from "vitest";
import {
  deviceScope,
  mobileCatalog,
  parseReceipts,
  receiptAllows,
} from "@/lib/mobile/mobile-api.server";
import { signOrderGrant, verifyOrderGrant } from "@/lib/security/order-access.server";
import { appReturnUrls } from "@/lib/integration/providers/clover/orders";
import { DEFAULT_BRAND_ID } from "@/config/brands";

const KEY = "k".repeat(40);
const OTHER = "o".repeat(40);

describe("MontrealHub app catalog", () => {
  const catalog = mobileCatalog("https://pppmtl.com", { onlineOrdering: true, interac: false });

  it("lists the real menu with absolute photo links", () => {
    expect(catalog.items.length).toBeGreaterThan(100);
    for (const item of catalog.items) {
      // Photos réelles seulement : PPP héberge les siennes, le traiteur NOEL garde sa photo Clover.
      expect(
        item.image.startsWith("https://pppmtl.com/") ||
          item.image.startsWith("https://cloverstatic.com/"),
      ).toBe(true);
      expect(item.name.fr.length).toBeGreaterThan(0);
    }
    expect(catalog.categories.every((c) => c.count > 0)).toBe(true);
  });

  it("excludes retained unavailable deep links from the mobile catalog", () => {
    const ids = new Set(catalog.items.map((item) => item.id));
    for (const id of ["clean-water", "cheesecake-chocolat-chips", "service-traiteur-noel"]) {
      expect(ids.has(id), id).toBe(false);
    }
    expect(ids.has("7up")).toBe(true);
  });

  it("shows every brand, default brand first, with rails pointing to menu items", () => {
    expect(catalog.brands[0]?.id).toBe(DEFAULT_BRAND_ID);
    expect(catalog.brands.length).toBe(17);
    const ids = new Set(catalog.items.map((i) => i.id));
    for (const brand of catalog.brands) {
      for (const rail of brand.rails) for (const id of rail.itemIds) expect(ids.has(id)).toBe(true);
      if (brand.id !== "ppp") expect(brand.markSvg).toContain("<svg");
    }
  });

  it("keeps the app on the active kitchens and verified public listings", () => {
    expect(catalog.kitchens.map((k) => k.id)).toEqual(["ndg", "st-leonard"]);
    for (const brand of catalog.brands) {
      expect(
        brand.kitchens.every((k) => catalog.kitchens.some((entry) => entry.id === k.kitchen)),
      ).toBe(true);
      expect(JSON.stringify(brand.description)).not.toMatch(/Hochelaga/i);
    }
    expect(catalog.brands.find((b) => b.id === "inntime")?.url).toBe(
      "https://pppmtl.com/marques/inntime",
    );
    expect(catalog.brands.find((b) => b.id === "popoulet")?.kitchens.map((k) => k.kitchen)).toEqual(
      ["st-leonard"],
    );
    expect(catalog.brands[0]?.kitchens.flatMap((k) => k.links)).toEqual([]);
    expect(catalog.locations[0]?.marketplaces.map((m) => m.id)).toContain("doordash");
  });

  it("excludes inactive or mismatched listings and keeps the correct merchant IDs", () => {
    const links = catalog.brands.flatMap((b) => b.kitchens.flatMap((k) => k.links));
    expect(JSON.stringify(links)).not.toMatch(
      /34525477|32501399|uqIfuehDRmeJXh_n09uwzg|hochelaga/i,
    );
    for (const end of [
      "bin-molle-%26-bin-dure-saint-leonard/dlawVUjRX0ampyoNI2aMCw",
      "gateaux-montreal-saint-leonard/1OAMUJcfXrSvotSCMfmKSA",
    ]) {
      expect(links.some((link) => link.url.en.endsWith(end) && link.url.fr.endsWith(end))).toBe(
        true,
      );
    }
  });

  it("never exposes a credential or a Clover merchant id", () => {
    const text = JSON.stringify(catalog);
    expect(text).not.toMatch(/token|secret|merchant/i);
  });

  it("turns Interac off when online ordering is off", () => {
    const off = mobileCatalog("https://pppmtl.com", { onlineOrdering: false, interac: true });
    expect(off.checkout.interac).toBe(false);
    expect(off.checkout.card).toBe(false);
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
    const urls = appReturnUrls("https://pppmtl.com", "ord_abc12345");
    expect(urls.success).toBe("https://pppmtl.com/app-return.html?order=ord_abc12345&paid=1");
    expect(urls.cancel).toContain("payment=cancelled");
  });
});
