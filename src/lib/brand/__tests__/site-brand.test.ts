import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * This deployment is the Pita Libanais site: it sells only its own brand's dishes (brand.menu), shows no other
 * brand's promotions, and serves its own domain. The rest of the suite runs with VITE_SITE_BRAND=ppp so the
 * order engine stays tested on the whole shared Clover catalog.
 */
describe("Pita Libanais site build", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("is the default brand on its own domain and on unknown hosts", async () => {
    vi.stubEnv("VITE_SITE_BRAND", "pitalibanais");
    vi.resetModules();
    const brands = await import("@/config/brands");
    expect(brands.DEFAULT_BRAND_ID).toBe("pitalibanais");
    expect(brands.resolveBrandId("pitalibanais.ca")).toBe("pitalibanais");
    expect(brands.resolveBrandId("www.pitalibanais.ca")).toBe("pitalibanais");
    expect(brands.resolveBrandId("evil.example.com")).toBe("pitalibanais");
    expect(brands.getBrand("pitalibanais").domain).toBe("pitalibanais.ca");
  });

  it("sells only the dishes listed for the brand, with no borrowed promotion", async () => {
    vi.stubEnv("VITE_SITE_BRAND", "pitalibanais");
    vi.resetModules();
    const { menuItems, offers } = await import("@/data/menu");
    const { brandDishIds, getBrand } = await import("@/config/brands");
    const { cloverItemMap } = await import("@/config/clover-item-map");
    const dishes = new Set(brandDishIds(getBrand("pitalibanais")));
    const allowedSites = new Set(
      cloverItemMap.filter((s) => dishes.has(s.clover)).map((s) => s.site),
    );
    expect(menuItems.length).toBeGreaterThan(0);
    expect(menuItems.every((i) => allowedSites.has(i.id))).toBe(true);
    expect(offers).toEqual([]);
  });

  it("shows this brand's name and phone, never another brand's profile", async () => {
    vi.stubEnv("VITE_SITE_BRAND", "pitalibanais");
    vi.resetModules();
    const { pppBusiness } = await import("@/config/business");
    const { externalPresence } = await import("@/config/external-presence");
    expect(pppBusiness.brandName).toBe("Pita Libanais");
    expect(pppBusiness.phone.display).toBe("450-999-4999");
    expect(pppBusiness.address.oneLine).toContain("6280 Av. Somerled");
    expect(Object.values(externalPresence.social).every((v) => v === null)).toBe(true);
    expect(JSON.stringify(pppBusiness)).not.toMatch(/ppp|pizzeria/i);
  });
});
