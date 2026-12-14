import { KITCHENS, formatTime, type KitchenId } from "@/config/brands";
import type { RestaurantLocation } from "@/config/locations";
import type { Lang } from "@/data/menu";

const locationSlugs: Record<KitchenId, string> = {
  ndg: "ndg",
  "st-leonard": "saint-leonard",
  hochelaga: "sainte-catherine",
};

export function locationSlug(kitchen: KitchenId) {
  return locationSlugs[kitchen];
}

/** The regular kitchen schedule is distinct from live merchant availability. */
export function locationHours(loc: RestaurantLocation) {
  if (loc.lifecycleStatus !== "open") return null;
  const kitchen = Object.values(KITCHENS).find((k) => locationSlugs[k.id] === loc.slug);
  return kitchen?.hours ?? null;
}

export function locationHoursText(loc: RestaurantLocation, lang: Lang) {
  const hours = locationHours(loc);
  if (!hours) return null;
  const { opens, closes } = hours;
  const overnight = closes < opens;
  if (lang === "es")
    return `Todos los días, de ${opens} a ${closes}${overnight ? " del día siguiente" : ""}`;
  if (lang === "fr")
    return `Tous les jours, de ${formatTime(opens, lang)} à ${formatTime(closes, lang)}${overnight ? " le lendemain" : ""}`;
  return `Every day, ${formatTime(opens, lang)} to ${formatTime(closes, lang)}${overnight ? " the next day" : ""}`;
}

export function locationHoursSchema(loc: RestaurantLocation) {
  const hours = locationHours(loc);
  if (!hours) return undefined;
  return [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      ...hours,
    },
  ];
}

export function locationLabel(loc: RestaurantLocation, lang: Lang) {
  const labels = {
    open: { fr: "En activité", en: "In operation", es: "En servicio" },
    temporarily_closed: {
      fr: "Fermé temporairement",
      en: "Temporarily closed",
      es: "Cerrado temporalmente",
    },
    coming_soon: { fr: "Ouverture prévue", en: "Opening soon", es: "Próxima apertura" },
    closed: { fr: "Fermé", en: "Closed", es: "Cerrado" },
  };
  return labels[loc.lifecycleStatus][lang];
}
