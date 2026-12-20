import { useState } from "react";
import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { currentBrand } from "@/lib/brand/current";
import { ExternalLink, Phone } from "lucide-react";
import { PPPHeader } from "@/components/layout/ppp-header";
import { PPPFooter } from "@/components/layout/ppp-footer";
import { MobileOrderBar } from "@/components/layout/mobile-order-bar";
import { SearchOverlay } from "@/components/search/search-overlay";
import { LocationSheet } from "@/components/layout/location-sheet";
import { OrderSheet } from "@/components/layout/order-sheet";
import { DirectOrderLookup } from "@/components/support/direct-order-lookup";
import { usePPP, useSelectedRestaurantLocation } from "@/context/ppp-store";
import { trackExternalOrder, trackProviderSelected } from "@/lib/analytics";
import { orderingChannels } from "@/config/external-presence";
import { canonicalUrl } from "@/config/site";

export const Route = createFileRoute("/track")({
  beforeLoad: () => {
    if (currentBrand().id === "pitalibanais") {
      throw redirect({ to: "/support" });
    }
  },
  head: () => ({
    meta: [
      { title: "Track your order | PPP Pizzeria Montréal" },
      {
        name: "description",
        content:
          "Find out where to track a PPP Pizzeria order — PPP Direct, phone orders, Uber Eats, DoorDash or Skip the Dishes.",
      },
      { property: "og:title", content: "Track your PPP order" },
      {
        property: "og:description",
        content: "Pick the way you ordered to find the right place to check its status.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: canonicalUrl("/track") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/track") }],
  }),
  component: TrackPage,
});

type Provider = "ppp_direct" | "phone" | "uber_eats" | "doordash" | "skip" | null;

const marketplaceMeta: Record<
  "uber_eats" | "doordash" | "skip",
  { labelEn: string; labelFr: string; appUrl: string }
> = {
  uber_eats: {
    labelEn: "Uber Eats",
    labelFr: "Uber Eats",
    appUrl: orderingChannels.find((c) => c.id === "uber_eats")!.trackingUrl,
  },
  doordash: {
    labelEn: "DoorDash",
    labelFr: "DoorDash",
    appUrl: orderingChannels.find((c) => c.id === "doordash")!.trackingUrl,
  },
  skip: {
    labelEn: "Skip the Dishes",
    labelFr: "Skip the Dishes",
    appUrl: orderingChannels.find((c) => c.id === "skip")!.trackingUrl,
  },
};

function TrackPage() {
  const { t, tr } = usePPP();
  const location = useSelectedRestaurantLocation();
  const [provider, setProvider] = useState<Provider>(null);
  function choose(p: Exclude<Provider, null>) {
    setProvider(p);
    trackProviderSelected(p);
  }

  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <PPPHeader />
      <main className="pt-14 lg:pt-24">
        <section className="border-b border-border bg-card/40">
          <div className="mx-auto max-w-[70rem] px-3 py-6 sm:px-6 sm:py-12">
            <p className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-accent">
              {t("Order status", "État de la commande", "Estado del pedido")}
            </p>
            <h1 className="mt-1 font-display text-4xl uppercase leading-none sm:text-7xl">
              {t("Track your order", "Suivre votre commande", "Sigue tu pedido")}
            </h1>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground">
              {t(
                "Select how you ordered to find your receipt or contact the right team.",
                "Choisissez votre mode de commande pour retrouver votre reçu ou joindre la bonne équipe.",
                "Elige cómo hiciste el pedido para ver tu recibo o contactar con el equipo correspondiente.",
              )}
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-[70rem] px-3 py-6 sm:px-6 lg:py-12">
          <p className="mb-3 text-[0.65rem] font-bold uppercase tracking-[0.3em] text-muted-foreground">
            {t("How did you order?", "Comment avez-vous commandé?", "¿Cómo hiciste el pedido?")}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {(
              [
                { key: "ppp_direct", en: "PPP Direct", fr: "PPP Direct" },
                { key: "phone", en: "Phone", fr: "Téléphone" },
                { key: "uber_eats", en: "Uber Eats", fr: "Uber Eats" },
                { key: "doordash", en: "DoorDash", fr: "DoorDash" },
                { key: "skip", en: "Skip", fr: "Skip" },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                aria-pressed={provider === p.key}
                onClick={() => choose(p.key)}
                className={`press-tap border px-3 py-3 text-center font-display text-sm uppercase leading-none focus-ppp ${
                  provider === p.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {t(p.en, p.fr, p.key === "phone" ? "Teléfono" : p.en)}
              </button>
            ))}
          </div>

          {provider === "ppp_direct" && (
            <div className="mt-8 border border-border p-5">
              <h2 className="font-display text-2xl uppercase leading-none">
                {t("PPP Direct orders", "Commandes PPP Direct", "Pedidos PPP Direct")}
              </h2>
              <DirectOrderLookup />
              <div>
                <Link
                  to="/support"
                  className="inline-flex py-3 text-sm font-semibold underline focus-ppp"
                >
                  {tr("navigation.support")}
                </Link>
              </div>
            </div>
          )}

          {provider === "phone" && (
            <div className="mt-8 border border-border p-5">
              <h2 className="font-display text-2xl uppercase leading-none">
                {t(
                  "Check a phone order",
                  "Suivre une commande téléphonique",
                  "Consultar un pedido telefónico",
                )}
              </h2>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                {t(
                  "Call the restaurant where you placed the order. Mention the location, the name on the order and when you called.",
                  "Appelez le restaurant où vous avez commandé. Précisez la succursale, le nom sur la commande et l’heure de votre appel.",
                  "Llama al restaurante donde hiciste el pedido. Indica la sucursal, el nombre del pedido y la hora de tu llamada.",
                )}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {location.lifecycleStatus === "open" && location.phone && (
                  <a
                    href={`tel:${location.phone.e164}`}
                    className="press-tap inline-flex items-center gap-2 bg-primary px-4 py-3 font-display text-sm uppercase text-primary-foreground focus-ppp"
                  >
                    <Phone className="h-4 w-4" />
                    {location.neighborhood} {location.phone.display}
                  </a>
                )}
                <Link
                  to="/phone-order"
                  className="press-tap inline-flex items-center gap-2 border border-border px-4 py-3 font-display text-sm uppercase hover:border-primary focus-ppp"
                >
                  {t(
                    "Phone ordering and hours",
                    "Commande par téléphone et horaires",
                    "Pedidos por teléfono y horarios",
                  )}
                </Link>
              </div>
            </div>
          )}

          {(provider === "uber_eats" || provider === "doordash" || provider === "skip") && (
            <div className="mt-8 border border-border p-5">
              <h2 className="font-display text-2xl uppercase leading-none">
                {t("Tracked on ", "Suivi sur ", "Seguimiento en ")}
                {marketplaceMeta[provider].labelEn}
              </h2>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                {t(
                  `Orders placed on ${marketplaceMeta[provider].labelEn} are tracked entirely in that app or on its website — PPP does not have access to live status for marketplace orders.`,
                  `Les commandes passées sur ${marketplaceMeta[provider].labelFr} se suivent dans l’application ou sur le site de cette plateforme.`,
                  `Consulta tu pedido de ${marketplaceMeta[provider].labelEn} en la aplicación o el sitio web de esa plataforma.`,
                )}
              </p>
              <a
                href={marketplaceMeta[provider].appUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackExternalOrder(provider, location.id, "/track")}
                className="press-tap mt-5 inline-flex items-center gap-2 border border-border px-4 py-2.5 font-display text-sm uppercase leading-none hover:border-primary focus-ppp"
              >
                {t(
                  `Open ${marketplaceMeta[provider].labelEn} orders`,
                  `Ouvrir les commandes ${marketplaceMeta[provider].labelFr}`,
                  `Abrir los pedidos de ${marketplaceMeta[provider].labelEn}`,
                )}
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          )}
        </div>
      </main>
      <PPPFooter />
      <MobileOrderBar />
      <SearchOverlay />
      <LocationSheet />
      <OrderSheet />
    </div>
  );
}
