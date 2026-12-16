/**
 * Multi-location registry for the PPP Pizzeria platform.
 *
 * Rules enforced here:
 * - `lifecycleStatus` (store lifecycle) is NOT the same as "open right now".
 *   Live open/closed is only derived when `hours.weekly` is configured.
 * - Every external destination is per-location. Global brand accounts live in
 *   `brandSocial`; a location falls back to them only when it has none.
 * - `null` means "not confirmed yet" and must render as a truthful fallback.
 *   Never invent a phone, hour, price or storefront link.
 */

import { formatTime } from "@/config/brands";
import { pppBusiness } from "@/config/business";
import { externalPresence } from "@/config/external-presence";

export type LocationLifecycle = "open" | "coming_soon" | "closed" | "temporarily_closed";

export interface LocationOrdering {
  /** PPP Direct in-app ordering is available for this store. */
  direct: boolean;
  uberEats: string | null;
  doorDash: string | null;
  skip: string | null;
  tooGoodToGo: string | null;
  clover: string | null;
}

export interface LocationSocial {
  facebook: string | null;
  instagram: string | null;
  tiktok: string | null;
  x: string | null;
}

export interface LocationGoogle {
  listingUrl: string | null;
  reviewsUrl: string | null;
  directionsUrl: string | null;
  embedUrl: string | null;
  rating: number | null;
  reviewCount: number | null;
  lastSyncedAt: string | null;
}

export interface LocationSupport {
  /** Who the customer must contact for an order placed on each channel. */
  directPhone: string | null;
  directPhoneDisplay: string | null;
  email: string | null;
  marketplaceNote: boolean;
}

export interface RestaurantLocation {
  id: string;
  slug: string;
  displayName: string;
  neighborhood: string;
  address: string;
  city: string;
  province: string;
  postalCode: string | null;
  phone: { display: string; e164: string } | null;
  lifecycleStatus: LocationLifecycle;
  /** Short truthful note when hours are not configured. */
  statusNote: string | null;
  openingHours: Record<string, { opens: string; closes: string }[]> | null;
  specialHours: Array<{ date: string; label: string }> | null;
  google: LocationGoogle;
  social: LocationSocial;
  ordering: LocationOrdering;
  discovery: { birdeye: string | null; restoEnLigne: string | null };
  legacy: Record<string, string>;
  support: LocationSupport;
  /** "verified" = this store's menu/prices have been confirmed for display. */
  menuScope: "verified" | "not-published";
  seo: { titleEn: string; titleFr: string; descriptionEn: string; descriptionFr: string };
  storyEn: string | null;
  storyFr: string | null;
}

/** Accounts that belong to the brand, not to one storefront. */
export const brandSocial = {
  facebook: externalPresence.social.facebook,
  instagram: externalPresence.social.instagram,
  tiktok: externalPresence.social.tiktok,
  x: externalPresence.social.x,
};

function mapsFor(query: string) {
  const q = encodeURIComponent(query);
  return {
    directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${q}`,
    embedUrl: `https://www.google.com/maps?q=${q}&output=embed`,
  };
}

const emptyOrdering: LocationOrdering = {
  direct: false,
  uberEats: null,
  doorDash: null,
  skip: null,
  tooGoodToGo: null,
  clover: null,
};

const emptySocial: LocationSocial = { facebook: null, instagram: null, tiktok: null, x: null };

export const NDG_LOCATION_ID = "loc-ndg-somerled";

export const restaurantLocations: RestaurantLocation[] = [
  {
    id: NDG_LOCATION_ID,
    slug: "ndg",
    displayName: "Pita Libanais — Notre-Dame-de-Grâce",
    neighborhood: "Notre-Dame-de-Grâce",
    address: pppBusiness.address.line1,
    city: pppBusiness.address.city,
    province: pppBusiness.address.province,
    postalCode: pppBusiness.address.postalCode,
    phone: { display: pppBusiness.phone.display, e164: pppBusiness.phone.e164 },
    lifecycleStatus: "open",
    statusNote: pppBusiness.hours.currentStatusNote,
    openingHours: pppBusiness.hours.weekly,
    specialHours: null,
    google: {
      listingUrl: pppBusiness.google.listingUrl,
      reviewsUrl: pppBusiness.google.reviewsUrl,
      directionsUrl: pppBusiness.google.directionsUrl,
      embedUrl: pppBusiness.google.embedUrl,
      rating: pppBusiness.googleProfile.rating,
      reviewCount: pppBusiness.googleProfile.reviewCount,
      lastSyncedAt: pppBusiness.googleProfile.lastSyncedAt,
    },
    social: emptySocial,
    ordering: { ...emptyOrdering, direct: true },
    discovery: { birdeye: null, restoEnLigne: null },
    legacy: {},
    support: {
      directPhone: pppBusiness.phone.e164,
      directPhoneDisplay: pppBusiness.phone.display,
      email: null,
      // No marketplace channel is confirmed for this brand yet (see external-presence.ts).
      marketplaceNote: false,
    },
    menuScope: "verified",
    seo: {
      titleEn: "Pita Libanais NDG — 6280 Av. Somerled, Montréal",
      titleFr: "Pita Libanais NDG — 6280 av. Somerled, Montréal",
      descriptionEn:
        "Lebanese food for pickup or delivery from Pita Libanais in Notre-Dame-de-Grâce: shish taouk, shawarma, plates and pitas to share.",
      descriptionFr:
        "Cuisine libanaise pour emporter ou en livraison chez Pita Libanais à Notre-Dame-de-Grâce : shish taouk, shawarma, assiettes et pitas à partager.",
    },
    storyEn: null,
    storyFr: null,
  },
  {
    id: "loc-saint-leonard",
    slug: "saint-leonard",
    displayName: "Pita Libanais — Saint-Léonard",
    neighborhood: "Saint-Léonard",
    address: "5839 Rue Jean-Talon E",
    city: "Saint-Léonard",
    province: "QC",
    postalCode: "H1S 1M4",
    phone: { display: pppBusiness.phone.display, e164: pppBusiness.phone.e164 },
    lifecycleStatus: "open",
    statusNote: null,
    openingHours: {
      monday: [{ opens: "11:00", closes: "23:00" }],
      tuesday: [{ opens: "11:00", closes: "23:00" }],
      wednesday: [{ opens: "11:00", closes: "23:00" }],
      thursday: [{ opens: "11:00", closes: "23:00" }],
      friday: [{ opens: "11:00", closes: "23:00" }],
      saturday: [{ opens: "11:00", closes: "23:00" }],
      sunday: [{ opens: "11:00", closes: "23:00" }],
    },
    specialHours: null,
    google: {
      listingUrl: null,
      reviewsUrl: null,
      ...mapsFor("5839 Rue Jean-Talon E, Saint-Léonard, QC H1S 1M4"),
      rating: null,
      reviewCount: null,
      lastSyncedAt: null,
    },
    social: emptySocial,
    ordering: { ...emptyOrdering },
    discovery: { birdeye: null, restoEnLigne: null },
    legacy: {},
    support: {
      directPhone: pppBusiness.phone.e164,
      directPhoneDisplay: pppBusiness.phone.display,
      email: null,
      marketplaceNote: false,
    },
    menuScope: "not-published",
    seo: {
      titleEn: "Pita Libanais Saint-Léonard — 5839 Rue Jean-Talon E, Montréal",
      titleFr: "Pita Libanais Saint-Léonard — 5839 rue Jean-Talon E, Montréal",
      descriptionEn:
        "Lebanese food for pickup or delivery from Pita Libanais in Saint-Léonard: shish taouk, shawarma, plates and pitas to share.",
      descriptionFr:
        "Cuisine libanaise pour emporter ou en livraison chez Pita Libanais à Saint-Léonard : shish taouk, shawarma, assiettes et pitas à partager.",
    },
    storyEn: null,
    storyFr: null,
  },
];

export const openLocations = restaurantLocations.filter((l) => l.lifecycleStatus === "open");
export const comingSoonLocations = restaurantLocations.filter(
  (l) => l.lifecycleStatus === "coming_soon",
);
export const pastLocations = restaurantLocations.filter(
  (l) => l.lifecycleStatus === "closed" || l.lifecycleStatus === "temporarily_closed",
);

export function locationBySlug(slug: string) {
  return restaurantLocations.find((l) => l.slug === slug);
}

export function locationById(id: string) {
  return restaurantLocations.find((l) => l.id === id);
}

/** A storefront can be open for visitors without a published ordering menu. */
export function canOrder(loc: RestaurantLocation) {
  return loc.lifecycleStatus === "open" && loc.ordering.direct && loc.menuScope === "verified";
}

export function locationSocial(loc: RestaurantLocation) {
  return {
    facebook: loc.social.facebook ?? brandSocial.facebook,
    instagram: loc.social.instagram ?? brandSocial.instagram,
    tiktok: loc.social.tiktok ?? brandSocial.tiktok,
    x: loc.social.x ?? brandSocial.x,
  };
}

export const defaultLocation = restaurantLocations[0]!;

/** The display choice takes precedence over the previous cart location on session restore. */
export function resolveStoreSelection(
  selectedId: string | undefined,
  cartId: string | null | undefined,
  menus: ReadonlyArray<{ id: string }>,
) {
  const requested = selectedId ?? cartId ?? NDG_LOCATION_ID;
  const loc = locationById(requested);
  return {
    selectedLocationId: loc?.id ?? NDG_LOCATION_ID,
    locationId: loc && canOrder(loc) && menus.some((menu) => menu.id === loc.id) ? loc.id : null,
  };
}

/** Only describe a schedule as daily when the same interval covers all seven days. */
export function dailyHours(loc: RestaurantLocation) {
  const week = loc.openingHours;
  const slot = week?.["monday"]?.[0];
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  if (
    !week ||
    !slot ||
    !days.every((key) => {
      const day = week[key];
      return day?.length === 1 && day[0]?.opens === slot.opens && day[0]?.closes === slot.closes;
    })
  )
    return null;
  return slot;
}

export function locationHoursText(loc: RestaurantLocation, lang: "en" | "fr" | "es") {
  const slot = dailyHours(loc);
  if (!slot)
    return (
      loc.statusNote ??
      (lang === "fr"
        ? "Appelez pour connaître les heures."
        : lang === "es"
          ? "Llama para consultar el horario."
          : "Call for hours.")
    );
  const { opens, closes } = slot;
  if (lang === "es") return `Todos los días de ${opens} a ${closes}`;
  if (lang === "fr")
    return `Tous les jours de ${formatTime(opens, lang)} à ${formatTime(closes, lang)}`;
  return `Daily from ${formatTime(opens, lang)} to ${formatTime(closes, lang)}`;
}
