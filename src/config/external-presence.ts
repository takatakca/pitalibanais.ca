/**
 * Single customer-facing registry of every external PPP destination.
 *
 * Canonical business truth (address / phone / brand) lives in
 * `src/config/business.ts`. Nothing here may override it: marketplaces and
 * directories are links, never authority.
 */

export type OrderingProvider = "direct" | "uber_eats" | "doordash" | "skip";
export type SocialProvider = "facebook" | "instagram" | "tiktok" | "x" | "google";

export interface OrderingChannelConfig {
  id: Exclude<OrderingProvider, "direct">;
  name: string;
  /** The restaurant's storefront on that marketplace — where an order is placed. */
  orderingUrl: string;
  /** That marketplace's own help/support destination — never the storefront. */
  supportUrl: string;
  /** Where a placed order can be tracked on that marketplace, if different from supportUrl. */
  trackingUrl: string;
  /** Local brand asset. null renders the branded-text fallback card. */
  logo: string | null;
  labelEn: string;
  labelFr: string;
}

/** Strips marketing/tracking params while keeping the store path intact. */
function clean(url: string) {
  try {
    const u = new URL(url);
    for (const key of [...u.searchParams.keys()]) {
      if (/^(srsltid|utm_|_t$|_r$|mibextid|pl$|fbclid|gclid|s$|t$)/i.test(key)) {
        u.searchParams.delete(key);
      }
    }
    return u.toString().replace(/\?$/, "");
  } catch {
    return url;
  }
}

/**
 * Pita Libanais has no live marketplace storefront confirmed (src/config/brands.ts marks them inactive or hidden),
 * so no ordering channel is published here. Another brand's store links are never reused.
 */
export const orderingChannels: OrderingChannelConfig[] = [];

const none = null as string | null;

/**
 * Pita Libanais external profiles. None is confirmed in this repository, so every value is null (never another
 * brand's profile). Fill each one from the live profile, then it appears on the site.
 */
export const externalPresence = {
  ordering: { direct: none, uberEats: none, doorDash: none, skip: none },
  social: { facebook: none, facebookNdg: none, instagram: none, tiktok: none, x: none },
  discovery: { google: none, birdeye: none, restoEnLigne: none },
  legacy: {
    yelpMontrealNord: none,
    trustindexMontrealNord: none,
    tripadvisorLegacy: none,
    tooGoodToGoMontrealNord: none,
    orderOnlineHochelaga: none,
    setmoreMontrealNord: none,
  },
};

/** Brand social profiles safe to publish in NDG structured data. */
export const currentBrandSameAs: string[] = [
  externalPresence.social.facebook,
  externalPresence.social.facebookNdg,
  externalPresence.social.instagram,
  externalPresence.social.tiktok,
  externalPresence.social.x,
].filter((u): u is string => !!u);
