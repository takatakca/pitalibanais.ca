import { locationHoursText, locationLabel } from "@/lib/location-hours";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin, Phone } from "lucide-react";
import { PPPHeader } from "@/components/layout/ppp-header";
import { PPPFooter } from "@/components/layout/ppp-footer";
import { MobileOrderBar } from "@/components/layout/mobile-order-bar";
import { SearchOverlay } from "@/components/search/search-overlay";
import { LocationSheet } from "@/components/layout/location-sheet";
import { OrderSheet } from "@/components/layout/order-sheet";
import { usePPP } from "@/context/ppp-store";
import { openLocations, restaurantLocations, type LocationLifecycle } from "@/config/locations";
import { canonicalUrl } from "@/config/site";
import { confirmedCentres, pendingCentresCount } from "@/config/locations-72";
import { currentBrand } from "@/lib/brand/current";
import { useBrand } from "@/context/brand";
import { FranchiseShell } from "@/components/franchise/franchise-shell";
import { PitaLibanaisKitchens } from "@/components/franchise/pita-libanais-kitchens";

const neighborhoods = new Intl.ListFormat("en-CA").format(openLocations.map((l) => l.neighborhood));
const description = neighborhoods
  ? `Find PPP Pizzeria addresses, hours, phone numbers and ordering options in ${neighborhoods}. Check planned openings and closures across Greater Montréal.`
  : "Check PPP Pizzeria locations, planned openings and closures across Greater Montréal.";

export const Route = createFileRoute("/locations/")({
  head: () => {
    if (currentBrand().id === "pitalibanais") {
      const title = "Locations | Pita Libanais";
      const description = "Find the two Pita Libanais kitchens and the shared public directory.";
      const url = canonicalUrl("/locations");
      return {
        meta: [
          { title },
          { name: "description", content: description },
          { property: "og:title", content: title },
          { property: "og:description", content: description },
          { property: "og:url", content: url },
        ],
        links: [{ rel: "canonical", href: url }],
      };
    }
    return {
      meta: [
        { title: "PPP Pizzeria Locations | Montréal & Area" },
        { name: "description", content: description },
        { property: "og:title", content: "PPP Pizzeria Locations" },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl("/locations") },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl("/locations") }],
    };
  },
  component: LocationsPage,
});

function LocationsPage() {
  const brand = useBrand();
  return brand.id === "pitalibanais" ? <PitaLibanaisLocations /> : <SharedLocationsPage />;
}

function PitaLibanaisLocations() {
  const { t } = usePPP();
  return (
    <FranchiseShell>
      <article className="mx-auto max-w-5xl space-y-6 px-4 py-24 sm:px-6">
        <h1 className="font-display text-4xl uppercase sm:text-6xl">
          {t(
            "Pita Libanais locations",
            "Emplacements Pita Libanais",
            "Sucursales de Pita Libanais",
          )}
        </h1>
        <PitaLibanaisKitchens />
        <ShoppingCentres />
        <p className="text-sm text-muted-foreground">
          {t(
            "Addresses awaiting confirmation: ",
            "Adresses à confirmer : ",
            "Direcciones pendientes de confirmar: ",
          )}
          {pendingCentresCount}
        </p>
      </article>
    </FranchiseShell>
  );
}

function ShoppingCentres() {
  const { t } = usePPP();
  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl uppercase leading-none">
        {t(
          "Shopping-centre addresses",
          "Adresses en centres d'achat",
          "Direcciones en centros comerciales",
        )}
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {confirmedCentres.map((c) => (
          <li key={c.id} className="border border-border bg-card p-4">
            <h3 className="font-display text-xl uppercase leading-tight">{c.name}</h3>
            <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                {c.address}, {c.city} ({c.province}) {c.postalCode}
                {!c.verified && (
                  <span className="mt-1 block text-xs uppercase tracking-wide">
                    {t("Address to be confirmed", "Adresse à confirmer", "Dirección por confirmar")}
                  </span>
                )}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SharedLocationsPage() {
  const { t } = usePPP();

  return (
    <div className="min-h-dvh bg-background pb-20 lg:pb-0">
      <PPPHeader />
      <main className="mx-auto max-w-[110rem] px-3 pt-24 sm:px-6 lg:pt-28">
        <h1 className="font-display text-5xl uppercase leading-[0.85] sm:text-7xl">
          {t("Our locations", "Nos restaurants", "Nuestros restaurantes")}
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          {t(
            "Choose a restaurant to see ordering options. Call before you visit to confirm today’s hours.",
            "Sélectionnez un restaurant pour voir les options de commande. Avant de vous déplacer, appelez pour confirmer l’horaire du jour.",
            "Elige un restaurante para ver cómo hacer tu pedido. Antes de ir, llama para confirmar el horario de hoy.",
          )}
        </p>

        <Section
          title={t("Operating restaurants", "Restaurants en activité", "Restaurantes en actividad")}
          status="open"
          badgeClass="border-primary text-foreground"
        />
        <Section
          title={t("Temporary closures", "Fermetures temporaires", "Cierres temporales")}
          status="temporarily_closed"
          badgeClass="border-border text-muted-foreground"
        />
        <Section
          title={t("Planned openings", "Ouvertures prévues", "Próximas aperturas")}
          status="coming_soon"
          badgeClass="border-accent text-accent"
        />
        <ShoppingCentres />
        <Section
          title={t("Former locations", "Anciens restaurants", "Antiguos locales")}
          status="closed"
          badgeClass="border-border text-muted-foreground"
        />
      </main>
      <PPPFooter />
      <MobileOrderBar />
      <SearchOverlay />
      <LocationSheet />
      <OrderSheet />
    </div>
  );
}

function Section({
  title,
  status,
  badgeClass,
}: {
  title: string;
  status: LocationLifecycle;
  badgeClass: string;
}) {
  const { t, lang } = usePPP();
  const locations = restaurantLocations.filter((l) => l.lifecycleStatus === status);
  if (locations.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl uppercase leading-none">{title}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {locations.map((l) => (
          <li key={l.id} className="border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-display text-xl uppercase leading-tight">{l.neighborhood}</h3>
              <span
                className={`border px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${badgeClass}`}
              >
                {locationLabel(l, lang)}
              </span>
            </div>
            <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                {l.address}, {l.city} ({l.province}) {l.postalCode}
              </span>
            </p>
            {status === "open" && (
              <p className="mt-2 text-sm font-semibold">{locationHoursText(l, lang)}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link
                to="/locations/$slug"
                params={{ slug: l.slug }}
                className="inline-flex min-h-11 items-center border border-border px-4 py-2 text-xs font-bold uppercase tracking-widest focus-ppp hover:border-primary"
              >
                {t("View details", "Voir les détails", "Ver detalles")}
                <span className="sr-only"> — {l.neighborhood}</span>
              </Link>
              {status === "open" && l.phone && (
                <a
                  href={`tel:${l.phone.e164}`}
                  className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold underline underline-offset-4 focus-ppp"
                >
                  <Phone aria-hidden="true" className="h-4 w-4 text-primary" />
                  <span className="sr-only">
                    {t("Call", "Appeler", "Llamar a")} {l.neighborhood}{" "}
                  </span>
                  {l.phone.display}
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
