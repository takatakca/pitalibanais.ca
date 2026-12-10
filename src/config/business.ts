import { PITA_LOGO } from "@/components/brand/brand-mark";
/**
 * Canonical customer-facing business record for this PPP website.
 *
 * Single source of truth: no component may hardcode the address, phone,
 * Google identity or social URLs. Values marked `null` are NOT confirmed and
 * must render as a truthful fallback rather than an invented value.
 */

import { currentBrandSameAs } from "@/config/external-presence";

export interface GoogleProfileSnapshot {
  /** Owner-supplied Google listing values. Replace with a live sync later. */
  rating: number | null;
  reviewCount: number | null;
  priceRange: string | null;
  /** ISO date of the last verified read of the Google listing. */
  lastSyncedAt: string | null;
}

export type DayKey =
  "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

export interface HoursConfig {
  /** null = weekly hours not confirmed yet. Never invent a schedule. */
  weekly: Record<DayKey, { opens: string; closes: string }[]> | null;
  specialHours: Array<{ date: string; opens: string; closes: string }> | null;
  holidayHours: Array<{ date: string; label: string; closed: boolean }> | null;
  temporaryClosure: { from: string; to: string | null; reason: string } | null;
  /** Short status string as last seen on the Google listing. */
  currentStatusNote: string | null;
}

const e164 = "+14509994999";

export const pppBusiness = {
  brandName: "Pita Libanais",
  locationName: "Notre Dame de Grace",
  shortLocationName: "NDG",
  displayName: "Pita Libanais (Notre-Dame-de-Grâce)",
  neighbourhood: "Notre-Dame-de-Grâce",

  address: {
    line1: "6280 Av. Somerled",
    city: "Montréal",
    province: "QC",
    postalCode: "H3X 2B6",
    country: "Canada",
    get oneLine() {
      return "6280 Av. Somerled, Montréal, QC H3X 2B6";
    },
  },

  phone: {
    display: "450-999-4999",
    e164,
    href: `tel:${e164}`,
  },

  /** Dedicated AI ordering line — null until provisioned. */
  aiOrderPhone: null as { display: string; e164: string; href: string } | null,

  website: "https://pitalibanais.ca/",

  /**
   * Pita Libanais has no confirmed Google listing id in this repository. Links are built from the address only
   * (a map search), never from another brand's listing. Replace with the real listing once read live.
   */
  google: {
    fid: "",
    ludocid: "",
    listingUrl:
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent("Pita Libanais, 6280 Av. Somerled, Montréal, QC H3X 2B6"),
    reviewsUrl:
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent("Pita Libanais, 6280 Av. Somerled, Montréal, QC H3X 2B6"),
    directionsUrl:
      "https://www.google.com/maps/dir/?api=1&destination=" +
      encodeURIComponent("Pita Libanais, 6280 Av. Somerled, Montréal, QC H3X 2B6"),
    embedUrl:
      "https://www.google.com/maps?q=" +
      encodeURIComponent("Pita Libanais, 6280 Av. Somerled, Montréal, QC H3X 2B6") +
      "&output=embed",
  },

  /** Owner-supplied listing snapshot. Sync from Google Business Profile later. */
  googleProfile: {
    // Not confirmed for Pita Libanais: never reuse another brand's rating.
    rating: null as number | null,
    reviewCount: null as number | null,
    priceRange: null as string | null,
    lastSyncedAt: null as string | null,
  } satisfies GoogleProfileSnapshot,

  hours: {
    // 11:00–23:00 every day (canonical TAKATAK data; the 16:00–3:00 exception is PPP NDG only).
    weekly: {
      monday: [{ opens: "11:00", closes: "23:00" }],
      tuesday: [{ opens: "11:00", closes: "23:00" }],
      wednesday: [{ opens: "11:00", closes: "23:00" }],
      thursday: [{ opens: "11:00", closes: "23:00" }],
      friday: [{ opens: "11:00", closes: "23:00" }],
      saturday: [{ opens: "11:00", closes: "23:00" }],
      sunday: [{ opens: "11:00", closes: "23:00" }],
    },
    specialHours: null,
    holidayHours: null,
    temporaryClosure: null,
    currentStatusNote: null,
  } satisfies HoursConfig,

  /** Confirmed by the Google listing. */
  serviceOptions: [
    { id: "pickup", en: "Pickup", fr: "Cueillette" },
    { id: "delivery", en: "Delivery", fr: "Livraison" },
  ],

  // No Pita Libanais social profile is confirmed here; PPP's handles are not reused.
  social: {
    instagram: null as string | null,
    facebook: null as string | null,
    x: null as string | null,
    pinterest: null as string | null,
  },

  /**
   * Listed on Google but named for Montréal-Nord — kept as a legacy external
   * link only. NOT the canonical NDG ordering menu.
   */
  legacyExternalMenuUrl: null as string | null,
} as const;

/**
 * Only current PPP-brand profiles. Legacy Montréal-Nord directory records are
 * deliberately excluded so NDG structured data stays unambiguous.
 */
export const businessSameAs = [pppBusiness.website, ...currentBrandSameAs];

/** Restaurant / LocalBusiness JSON-LD built only from confirmed fields. */
export function businessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: pppBusiness.displayName,
    logo: new URL(PITA_LOGO, pppBusiness.website).href,
    url: pppBusiness.website,
    telephone: pppBusiness.phone.e164,
    priceRange: pppBusiness.googleProfile.priceRange ?? undefined,
    servesCuisine: ["Lebanese", "Shawarma", "Shish taouk"],
    address: {
      "@type": "PostalAddress",
      streetAddress: pppBusiness.address.line1,
      addressLocality: pppBusiness.address.city,
      addressRegion: pppBusiness.address.province,
      postalCode: pppBusiness.address.postalCode,
      addressCountry: "CA",
    },
    hasMap: pppBusiness.google.listingUrl,
    sameAs: businessSameAs,
    aggregateRating:
      pppBusiness.googleProfile.rating && pppBusiness.googleProfile.reviewCount
        ? {
            "@type": "AggregateRating",
            ratingValue: pppBusiness.googleProfile.rating,
            reviewCount: pppBusiness.googleProfile.reviewCount,
          }
        : undefined,
  };
}
