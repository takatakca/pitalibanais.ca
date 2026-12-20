import { locationLabel, locationHoursSchema, locationHoursText } from "@/lib/location-hours";
import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { ExternalLink, MapPin, Phone } from "lucide-react";
import { PPPHeader } from "@/components/layout/ppp-header";
import { PPPFooter } from "@/components/layout/ppp-footer";
import { MobileOrderBar } from "@/components/layout/mobile-order-bar";
import { SearchOverlay } from "@/components/search/search-overlay";
import { LocationSheet } from "@/components/layout/location-sheet";
import { OrderSheet } from "@/components/layout/order-sheet";
import { usePPP } from "@/context/ppp-store";
import { canOrder, locationBySlug, locationSocial, restaurantLocations } from "@/config/locations";
import { getBrand, orderLinkUrl } from "@/config/brands";
import { orderingChannels } from "@/config/external-presence";
import { canonicalUrl } from "@/config/site";
import { currentBrand } from "@/lib/brand/current";
import { kitchenLocation } from "@/lib/brand/directory";

export const Route = createFileRoute("/locations/$slug")({
  beforeLoad: ({ params }) => {
    const brand = currentBrand();
    if (brand.id !== "pitalibanais") return;
    const active = brand.kitchens.find(
      ({ kitchen }) => kitchenLocation(kitchen)?.slug === params.slug,
    );
    if (!active) throw notFound();
    throw redirect({ to: "/locations", hash: "kitchen-" + active.kitchen });
  },
  loader: ({ params }) => {
    const loc = locationBySlug(params.slug);
    if (!loc) throw notFound();
    return loc;
  },
  head: ({ loaderData }) => {
    const loc = loaderData ?? restaurantLocations[0]!;
    return {
      meta: [
        { title: loc.seo.titleEn },
        { name: "description", content: loc.seo.descriptionEn },
        { property: "og:title", content: loc.seo.titleEn },
        { property: "og:description", content: loc.seo.descriptionEn },
        { property: "og:type", content: "restaurant.restaurant" },
        { property: "og:url", content: canonicalUrl(`/locations/${loc.slug}`) },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl(`/locations/${loc.slug}`) }],
      scripts:
        loc.lifecycleStatus === "open"
          ? [
              {
                type: "application/ld+json",
                children: JSON.stringify({
                  "@context": "https://schema.org",
                  "@type": "Restaurant",
                  name: loc.displayName,
                  openingHoursSpecification: locationHoursSchema(loc),
                  telephone: loc.phone?.e164 ?? undefined,
                  address: {
                    "@type": "PostalAddress",
                    streetAddress: loc.address,
                    addressLocality: loc.city,
                    addressRegion: loc.province,
                    postalCode: loc.postalCode ?? undefined,
                    addressCountry: "CA",
                  },
                  hasMap: loc.google.listingUrl ?? loc.google.directionsUrl ?? undefined,
                }),
              },
            ]
          : [],
    };
  },
  component: LocationDetailPage,
});

function LocationDetailPage() {
  const loc = Route.useLoaderData();
  const { t, lang } = usePPP();
  const hours = locationHoursText(loc, lang);
  const social = locationSocial(loc);
  const orderable = canOrder(loc);
  const temporarilyClosed = loc.lifecycleStatus === "temporarily_closed";
  const isClosed = loc.lifecycleStatus === "closed" || temporarilyClosed;
  const isComingSoon = loc.lifecycleStatus === "coming_soon";
  const menuListing =
    loc.slug === "saint-leonard" && loc.lifecycleStatus === "open"
      ? getBrand("ppp")
          .kitchens.find((k) => k.kitchen === "st-leonard")
          ?.orderLinks.find((link) => link.platform === "ubereats" && !link.live && link.menuOnly)
      : undefined;
  const marketplaces = [
    { id: "uber_eats", url: loc.ordering.uberEats },
    { id: "doordash", url: loc.ordering.doorDash },
    { id: "skip", url: loc.ordering.skip },
  ]
    .map((m) => ({ ...m, meta: orderingChannels.find((c) => c.id === m.id) }))
    .filter((m) => m.url);

  return (
    <div className="min-h-dvh bg-background pb-20 lg:pb-0">
      <PPPHeader pageLocation={loc} />
      <main className="mx-auto max-w-[110rem] px-3 pt-24 sm:px-6 lg:pt-28">
        <Link
          to="/locations"
          className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground focus-ppp"
        >
          ← {t("All locations", "Tous les emplacements", "Todas las sucursales")}
        </Link>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-5xl uppercase leading-[0.85] sm:text-7xl">
              {loc.neighborhood}
            </h1>
            <p className="mt-1 font-display text-lg uppercase tracking-[0.2em] text-accent">
              {loc.displayName}
            </p>
          </div>
          <span
            className={`border px-3 py-1.5 text-xs font-bold uppercase tracking-widest ${
              isClosed
                ? "border-border text-muted-foreground"
                : isComingSoon
                  ? "border-accent text-accent"
                  : "border-primary text-foreground"
            }`}
          >
            {locationLabel(loc, lang)}
          </span>
        </div>

        {loc.storyEn && (
          <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
            {t(loc.storyEn, loc.storyFr ?? loc.storyEn)}
          </p>
        )}

        {loc.lifecycleStatus === "closed" && (
          <div className="mt-6 border border-dashed border-border p-5">
            <p className="font-display text-xl uppercase leading-none">
              {t("Part of our story", "Un chapitre de notre histoire")}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {t(
                "This location is no longer operating. Its address and phone number are historical and cannot be used to place an order.",
                "Cet emplacement n'est plus en activité. Son adresse et son numéro sont historiques et ne peuvent pas servir à commander.",
              )}
            </p>
            <Link
              to="/locations"
              className="mt-4 inline-block bg-primary px-5 py-3 font-display text-lg uppercase leading-none text-primary-foreground focus-ppp"
            >
              {t("Find another PPP location", "Trouver un autre emplacement PPP")}
            </Link>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div>
            <address className="not-italic">
              <p className="flex items-start gap-2 text-base">
                <MapPin className="mt-1 h-4 w-4 shrink-0 text-primary" />
                <span>
                  {loc.address}
                  <br />
                  {loc.city}, {loc.province} {loc.postalCode ?? ""}
                </span>
              </p>
              {loc.lifecycleStatus === "open" && loc.phone && (
                <a
                  href={`tel:${loc.phone.e164}`}
                  className="mt-2 flex items-center gap-2 text-base hover:text-accent focus-ppp"
                >
                  <Phone className="h-4 w-4 shrink-0 text-primary" />
                  {loc.phone.display}
                </a>
              )}
            </address>

            {hours && <p className="mt-4 text-sm font-semibold">{hours}</p>}
            <div
              id="location-options"
              tabIndex={-1}
              className="mt-5 grid scroll-mt-28 gap-2 sm:grid-cols-2"
            >
              {orderable ? (
                <Link
                  to="/order"
                  className="bg-primary px-5 py-3.5 font-display text-lg uppercase leading-none text-primary-foreground focus-ppp"
                >
                  {t("Order", "Commander", "Pedir")}
                </Link>
              ) : loc.lifecycleStatus === "open" && loc.phone ? (
                <a
                  href={`tel:${loc.phone.e164}`}
                  className="flex items-center justify-center gap-2 bg-primary px-5 py-3.5 font-display text-lg uppercase leading-none text-primary-foreground focus-ppp"
                >
                  <Phone aria-hidden className="h-4 w-4" />
                  {t("Call the restaurant", "Appeler le restaurant", "Llamar al restaurante")}
                </a>
              ) : temporarilyClosed || isComingSoon ? (
                <Link to="/locations" className="border border-border px-4 py-3 focus-ppp">
                  {t(
                    "Find another location",
                    "Trouver une autre succursale",
                    "Buscar otra sucursal",
                  )}
                </Link>
              ) : null}
              {loc.lifecycleStatus === "open" && loc.google.directionsUrl && (
                <a
                  href={loc.google.directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 border border-border px-5 py-3.5 font-display text-lg uppercase leading-none focus-ppp hover:border-primary"
                >
                  {t("Directions", "Itinéraire", "Cómo llegar")}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            {orderable && marketplaces.length === 0 && (
              <p className="mt-4 text-xs uppercase tracking-widest text-muted-foreground">
                {t("PPP Direct only", "PPP Direct seulement", "Solo PPP Direct")}
              </p>
            )}

            {menuListing && (
              <p className="mt-4 text-sm">
                <a
                  className="inline-block py-2 font-semibold underline underline-offset-4 focus-ppp"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={orderLinkUrl(menuListing, lang)}
                >
                  {t(
                    "View the menu on Uber Eats",
                    "Consulter le menu sur Uber Eats",
                    "Ver el menú en Uber Eats",
                  )}
                  <ExternalLink aria-hidden className="ml-1 inline h-4 w-4" />
                </a>
                <span className="block text-muted-foreground">
                  {t(
                    "Enter your address on Uber Eats to check delivery availability.",
                    "Entrez votre adresse sur Uber Eats pour vérifier si la livraison est offerte.",
                    "Ingresa tu dirección en Uber Eats para consultar la disponibilidad de entrega.",
                  )}
                </span>
              </p>
            )}

            {marketplaces.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {marketplaces.map((m) => (
                  <li key={m.id}>
                    <a
                      href={m.url!}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-border px-3 py-2 text-xs font-bold uppercase tracking-widest focus-ppp hover:border-primary"
                    >
                      {m.meta?.name ?? m.id}
                    </a>
                  </li>
                ))}
              </ul>
            )}

            {(social.facebook || social.instagram || social.tiktok || social.x) && (
              <ul className="mt-6 flex flex-wrap gap-2">
                {social.instagram && (
                  <li>
                    <a
                      href={social.instagram}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-border px-3 py-2 text-xs font-bold uppercase tracking-widest focus-ppp hover:border-primary"
                    >
                      Instagram
                    </a>
                  </li>
                )}
                {social.facebook && (
                  <li>
                    <a
                      href={social.facebook}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-border px-3 py-2 text-xs font-bold uppercase tracking-widest focus-ppp hover:border-primary"
                    >
                      Facebook
                    </a>
                  </li>
                )}
                {social.tiktok && (
                  <li>
                    <a
                      href={social.tiktok}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-border px-3 py-2 text-xs font-bold uppercase tracking-widest focus-ppp hover:border-primary"
                    >
                      TikTok
                    </a>
                  </li>
                )}
                {social.x && (
                  <li>
                    <a
                      href={social.x}
                      target="_blank"
                      rel="noreferrer"
                      className="border border-border px-3 py-2 text-xs font-bold uppercase tracking-widest focus-ppp hover:border-primary"
                    >
                      X
                    </a>
                  </li>
                )}
              </ul>
            )}
          </div>

          {loc.lifecycleStatus === "open" && loc.google.embedUrl && (
            <div className="border border-border">
              <iframe
                title={t(`Map to ${loc.neighborhood}`, `Carte vers ${loc.neighborhood}`)}
                src={loc.google.embedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-72 w-full grayscale-[0.35] contrast-[1.1] lg:h-full"
              />
            </div>
          )}
        </div>
      </main>
      <PPPFooter pageLocation={loc} />
      <MobileOrderBar locationDetails />
      <SearchOverlay />
      <LocationSheet />
      <OrderSheet pageLocation={loc} />
    </div>
  );
}
