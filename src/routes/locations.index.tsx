import { createFileRoute, Link } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { PPPHeader } from "@/components/layout/ppp-header";
import { PPPFooter } from "@/components/layout/ppp-footer";
import { MobileOrderBar } from "@/components/layout/mobile-order-bar";
import { SearchOverlay } from "@/components/search/search-overlay";
import { LocationSheet } from "@/components/layout/location-sheet";
import { OrderSheet } from "@/components/layout/order-sheet";
import { usePPP } from "@/context/ppp-store";
import {
  canOrder,
  locationHoursText,
  comingSoonLocations,
  openLocations,
  pastLocations,
} from "@/config/locations";
import { confirmedCentres } from "@/config/locations-72";
import { canonicalUrl } from "@/config/site";

export const Route = createFileRoute("/locations/")({
  head: () => ({
    meta: [
      { title: "Succursales Pita Libanais | NDG et Saint-Léonard" },
      {
        name: "description",
        content:
          "Adresses, téléphone et heures de Pita Libanais au 6280, avenue Somerled à NDG et au 5839, rue Jean-Talon Est à Saint-Léonard.",
      },
      { property: "og:title", content: "Succursales Pita Libanais" },
      {
        property: "og:description",
        content: "Trouvez nos succursales à Notre-Dame-de-Grâce et à Saint-Léonard.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalUrl("/locations") },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/locations") }],
  }),
  component: LocationsPage,
});

function LocationsPage() {
  const { t } = usePPP();

  return (
    <div className="min-h-dvh bg-background pb-20 lg:pb-0">
      <PPPHeader />
      <main className="mx-auto max-w-[110rem] px-3 pt-24 sm:px-6 lg:pt-28">
        <h1 className="font-display text-5xl uppercase leading-[0.85] sm:text-7xl">
          {t("Our locations", "Nos emplacements", "Nuestras sucursales")}
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          {t(
            `Find the address and hours for each Pita Libanais restaurant in Montréal.`,
            `Retrouvez l’adresse et les heures de chaque succursale de Pita Libanais à Montréal.`,
            "Consulta la dirección y el horario de cada sucursal de Pita Libanais en Montreal.",
          )}
        </p>

        <Section
          title={t("Restaurants", "Succursales", "Sucursales")}
          locations={openLocations}
          badgeClass="border-primary text-accent"
        />
        <Section
          title={t("Coming soon", "Bientôt ouvert")}
          locations={comingSoonLocations}
          badgeClass="border-accent text-accent"
        />
        <section className="mt-10" aria-labelledby="centres-heading">
          <h2 id="centres-heading" className="font-display text-2xl uppercase leading-none">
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
                        {t(
                          "Address to be confirmed",
                          "Adresse à confirmer",
                          "Dirección por confirmar",
                        )}
                      </span>
                    )}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        </section>
        <Section
          title={t("Past locations", "Anciens emplacements")}
          locations={pastLocations}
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
  locations,
  badgeClass,
}: {
  title: string;
  locations: typeof openLocations;
  badgeClass: string;
}) {
  const { t, lang } = usePPP();
  if (locations.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl uppercase leading-none">{title}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {locations.map((l) => (
          <li key={l.id} className="border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-xl uppercase leading-tight">{l.neighborhood}</p>
              <span
                className={`shrink-0 border px-2 py-0.5 text-[0.55rem] font-bold uppercase tracking-widest ${badgeClass}`}
              >
                {l.lifecycleStatus === "open"
                  ? canOrder(l)
                    ? t("Menu", "Menu", "Menú")
                    : t("By phone", "Par téléphone", "Por teléfono")
                  : l.lifecycleStatus === "coming_soon"
                    ? t("Coming soon", "Bientôt")
                    : t("Closed", "Fermé")}
              </span>
            </div>
            <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>
                {l.address}, {l.city} ({l.province})
              </span>
            </p>
            {l.lifecycleStatus === "open" && (
              <p className="mt-2 text-sm">{locationHoursText(l, lang)}</p>
            )}
            <Link
              to="/locations/$slug"
              params={{ slug: l.slug }}
              className="mt-3 inline-block border border-border px-4 py-2 text-xs font-bold uppercase tracking-widest focus-ppp hover:border-primary"
            >
              {canOrder(l)
                ? t("Order / details", "Commander / détails", "Pedir / detalles")
                : t("View details", "Voir les détails", "Ver detalles")}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
