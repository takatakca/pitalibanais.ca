import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink, Facebook, Instagram, Mail, MapPin, Phone } from "lucide-react";
import { PPPHeader } from "@/components/layout/ppp-header";
import { PPPFooter } from "@/components/layout/ppp-footer";
import { MobileOrderBar } from "@/components/layout/mobile-order-bar";
import { SearchOverlay } from "@/components/search/search-overlay";
import { LocationSheet } from "@/components/layout/location-sheet";
import { OrderSheet } from "@/components/layout/order-sheet";
import { usePPP, useSelectedRestaurantLocation } from "@/context/ppp-store";
import { locationSocial, restaurantLocations } from "@/config/locations";
import { canonicalUrl } from "@/config/site";
import { useBrand } from "@/context/brand";
import { brandKitchen, brandPhone } from "@/config/brands";
import { currentBrand } from "@/lib/brand/current";
import { FranchiseShell } from "@/components/franchise/franchise-shell";
import { locationHoursText, locationLabel } from "@/lib/location-hours";

export const Route = createFileRoute("/contact")({
  head: () => {
    if (currentBrand().id === "pitalibanais") {
      const title = "Contact | Pita Libanais";
      const description =
        "Phone, addresses, hours and directions for the two Pita Libanais kitchens.";
      const url = canonicalUrl("/contact");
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
        { title: "Contact | PPP Pizzeria Montréal" },
        {
          name: "description",
          content:
            "Find restaurant phone numbers and directions or contact PPP Pizzeria about careers, franchises and general enquiries.",
        },
        { property: "og:title", content: "PPP Contact" },
        {
          property: "og:description",
          content: "Per-location contact info plus general brand, franchise and careers contact.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl("/contact") },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl("/contact") }],
    };
  },
  component: ContactPage,
});

type Topic = "location" | "general";
type GeneralTopic = "brand" | "franchise" | "careers" | "press";

/** Owner-supplied legacy support inbox — kept as a labeled fallback only. */
const LEGACY_OWNER_EMAIL = "on2go.ca@gmail.com";

function ContactPage() {
  const brand = useBrand();
  return brand.id === "pitalibanais" ? <PitaLibanaisContact /> : <SharedContactPage />;
}

function PitaLibanaisContact() {
  const { t } = usePPP();
  const brand = useBrand();
  const phone = brandPhone(brand);
  const kitchens = brand.kitchens.map(({ kitchen }) => brandKitchen(brand, kitchen));

  return (
    <FranchiseShell>
      <article className="mx-auto max-w-3xl space-y-6 px-4 py-24 sm:px-6">
        <h1 className="font-display text-4xl uppercase sm:text-6xl">
          {t("Contact Pita Libanais", "Contactez Pita Libanais", "Contacta con Pita Libanais")}
        </h1>
        <ul className="grid gap-4 sm:grid-cols-2">
          {kitchens.map((kitchen) => {
            const address =
              kitchen.street +
              ", " +
              kitchen.city +
              ", " +
              kitchen.region +
              " " +
              kitchen.postalCode;
            const directions =
              "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(address);
            return (
              <li className="space-y-2 border border-border bg-card p-5" key={kitchen.id}>
                <h2 className="font-display text-2xl uppercase">{kitchen.area}</h2>
                <address className="not-italic">{address}</address>
                {kitchen.hours && (
                  <p>
                    {kitchen.hours.opens}–{kitchen.hours.closes}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  <a className="font-semibold text-primary underline" href={"tel:" + phone.e164}>
                    {phone.display}
                  </a>
                  <a className="font-semibold text-primary underline" href={directions}>
                    {t("Directions", "Itinéraire", "Cómo llegar")}
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      </article>
    </FranchiseShell>
  );
}

function SharedContactPage() {
  const { t, lang } = usePPP();
  const [topic, setTopic] = useState<Topic>("location");
  const selected = useSelectedRestaurantLocation();
  const [locSlug, setLocSlug] = useState<string | null>(null);
  const [generalTopic, setGeneralTopic] = useState<GeneralTopic>("brand");

  const location = restaurantLocations.find((l) => l.slug === locSlug) ?? selected;
  const social = locationSocial(location);
  const active = location.lifecycleStatus === "open";
  const hours = locationHoursText(location, lang);

  const generalLabels: Record<GeneralTopic, string> = {
    brand: t("General question", "Question générale", "Consulta general"),
    franchise: t("Franchise", "Franchise", "Franquicia"),
    careers: t("Careers", "Carrières", "Empleo"),
    press: t("Press", "Presse", "Prensa"),
  };

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <PPPHeader {...(topic === "location" ? { pageLocation: location } : {})} />
      <main className="pt-14 lg:pt-24">
        <section className="border-b border-border bg-card/40">
          <div className="mx-auto max-w-[110rem] px-3 py-6 sm:px-6 sm:py-12">
            <p className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-accent">
              {t("Contact PPP", "Contactez PPP", "Contacta con PPP")}
            </p>
            <h1 className="mt-1 font-display text-4xl uppercase leading-none sm:text-7xl">
              {t("Talk to us", "Parlez-nous", "Habla con nosotros")}
            </h1>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground">
              {t(
                "Choose a restaurant for its phone number and directions. For careers, franchises or media enquiries, select General / corporate.",
                "Choisissez une succursale pour obtenir son numéro et l’itinéraire. Pour les emplois, les franchises ou les médias, sélectionnez Général / corporatif.",
                "Elige una sucursal para ver su teléfono y cómo llegar. Para empleo, franquicias o prensa, selecciona General / empresa.",
              )}
            </p>
            <Link
              to="/support"
              className="mt-4 inline-flex min-h-11 items-center font-display text-sm uppercase underline decoration-primary underline-offset-4 focus-ppp"
            >
              {t(
                "Get help with an order",
                "Obtenir de l’aide pour une commande",
                "Obtener ayuda con un pedido",
              )}
            </Link>
          </div>
        </section>

        <div className="mx-auto max-w-[110rem] px-3 py-6 sm:px-6 lg:py-12">
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={topic === "location"}
              onClick={() => setTopic("location")}
              className={`press-tap border px-4 py-2.5 font-display text-sm uppercase leading-none focus-ppp ${
                topic === "location"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("Location", "Succursale", "Sucursal")}
            </button>
            <button
              type="button"
              aria-pressed={topic === "general"}
              onClick={() => setTopic("general")}
              className={`press-tap border px-4 py-2.5 font-display text-sm uppercase leading-none focus-ppp ${
                topic === "general"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("General / corporate", "Général / corporatif", "General / empresa")}
            </button>
          </div>

          {topic === "location" ? (
            <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
              <div className="flex flex-row flex-wrap gap-1.5 lg:flex-col">
                {restaurantLocations.map((l) => (
                  <button
                    key={l.slug}
                    type="button"
                    aria-pressed={location.slug === l.slug}
                    onClick={() => setLocSlug(l.slug)}
                    className={`press-tap border px-3 py-2.5 text-left font-display text-sm uppercase leading-tight focus-ppp ${
                      location.slug === l.slug
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-foreground hover:border-primary"
                    }`}
                  >
                    {l.neighborhood}
                    {l.lifecycleStatus !== "open" && (
                      <span className="ml-1.5 text-xs font-normal normal-case">
                        ({locationLabel(l, lang)})
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div
                id="location-options"
                tabIndex={-1}
                className="scroll-mt-28 border border-border bg-card p-4 focus-ppp sm:p-6"
              >
                <h2 className="font-display text-2xl uppercase leading-none">
                  {location.displayName}
                </h2>
                <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  {location.address}, {location.city}, {location.province}
                  {location.postalCode ? ` ${location.postalCode}` : ""}
                </p>

                {hours && <p className="mt-2 text-sm">{hours}</p>}
                {active ? (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {location.phone && (
                      <a
                        href={`tel:${location.phone.e164}`}
                        className="flex items-center gap-2 border border-border px-3 py-3 text-sm font-bold uppercase tracking-wide transition-colors hover:border-primary focus-ppp"
                      >
                        <Phone className="h-4 w-4 text-primary" />
                        {location.phone.display}
                      </a>
                    )}
                    {location.google.directionsUrl && (
                      <a
                        href={location.google.directionsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 border border-border px-3 py-3 text-sm font-bold uppercase tracking-wide transition-colors hover:border-primary focus-ppp"
                      >
                        <MapPin className="h-4 w-4 text-primary" />
                        {t("Directions", "Itinéraire", "Cómo llegar")}
                        <ExternalLink className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="mt-4 border border-border bg-background p-3 text-sm">
                    {locationLabel(location, lang)}.{" "}
                    <Link to="/locations" className="underline underline-offset-4 focus-ppp">
                      {t(
                        "Find another restaurant",
                        "Trouver une autre succursale",
                        "Buscar otra sucursal",
                      )}
                    </Link>
                  </p>
                )}

                <div className="mt-3 flex gap-2">
                  {social.facebook && (
                    <a
                      href={social.facebook}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Facebook"
                      className="border border-border p-2.5 transition-colors hover:border-primary focus-ppp"
                    >
                      <Facebook className="h-4 w-4" />
                    </a>
                  )}
                  {social.instagram && (
                    <a
                      href={social.instagram}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Instagram"
                      className="border border-border p-2.5 transition-colors hover:border-primary focus-ppp"
                    >
                      <Instagram className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
              <div className="flex flex-row flex-wrap gap-1.5 lg:flex-col">
                {(Object.keys(generalLabels) as GeneralTopic[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={generalTopic === k}
                    onClick={() => setGeneralTopic(k)}
                    className={`press-tap border px-3 py-2.5 text-left font-display text-sm uppercase leading-tight focus-ppp ${
                      generalTopic === k
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-foreground hover:border-primary"
                    }`}
                  >
                    {generalLabels[k]}
                  </button>
                ))}
              </div>

              <div className="border border-border bg-card p-4 sm:p-6">
                <h2 className="font-display text-2xl uppercase leading-none">
                  {generalLabels[generalTopic]}
                </h2>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  {generalTopic === "franchise" &&
                    t(
                      "Interested in a PPP franchise? Tell us which area you have in mind.",
                      "Une franchise PPP vous intéresse? Indiquez le secteur que vous envisagez.",
                      "¿Te interesa una franquicia de PPP? Indica en qué zona.",
                    )}
                  {generalTopic === "careers" &&
                    t(
                      "Looking for kitchen, counter or delivery work? Tell us which location and role interests you.",
                      "Vous cherchez un emploi en cuisine, au comptoir ou en livraison? Précisez la succursale et le poste qui vous intéressent.",
                      "¿Buscas trabajo en cocina, mostrador o reparto? Indica la sucursal y el puesto que te interesan.",
                    )}
                  {generalTopic === "press" &&
                    t(
                      "Media and press enquiries can be sent to the address below.",
                      "Les demandes des médias peuvent être envoyées à l'adresse ci-dessous.",
                      "Envía tus consultas de prensa a la dirección indicada abajo.",
                    )}
                  {generalTopic === "brand" &&
                    t(
                      "For general questions about PPP, use the address below.",
                      "Pour toute question générale sur PPP, écrivez à l’adresse ci-dessous.",
                      "Para preguntas generales sobre PPP, escribe a la dirección de abajo.",
                    )}
                </p>

                <a
                  href={`mailto:${LEGACY_OWNER_EMAIL}`}
                  className="press-tap mt-4 inline-flex items-center gap-2 bg-primary px-4 py-3 font-display text-lg uppercase leading-none text-primary-foreground focus-ppp"
                >
                  <Mail className="h-4 w-4" />
                  {LEGACY_OWNER_EMAIL}
                </a>
                <p className="mt-2 text-[0.65rem] uppercase tracking-widest text-muted-foreground">
                  {t(
                    "Temporary contact for PPP. For an order in progress, call the restaurant.",
                    "Adresse temporaire de PPP. Pour une commande en cours, appelez la succursale.",
                    "Correo temporal de PPP. Para un pedido en curso, llama a la sucursal.",
                  )}
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
      <PPPFooter pageLocation={topic === "location" ? location : selected} />
      <MobileOrderBar locationDetails={topic === "location"} />
      <SearchOverlay />
      <LocationSheet />
      <OrderSheet pageLocation={topic === "location" ? location : selected} />
    </div>
  );
}
