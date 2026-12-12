import { PITA_CONTACT_EMAIL } from "@/config/brands";
import { createFileRoute } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { PPPHeader } from "@/components/layout/ppp-header";
import { PPPFooter } from "@/components/layout/ppp-footer";
import { MobileOrderBar } from "@/components/layout/mobile-order-bar";
import { SearchOverlay } from "@/components/search/search-overlay";
import { LocationSheet } from "@/components/layout/location-sheet";
import { OrderSheet } from "@/components/layout/order-sheet";
import { Reveal } from "@/components/motion/reveal";
import { usePPP } from "@/context/ppp-store";
import { openLocations } from "@/config/locations";
import storefront from "@/assets/storefront-night.jpg";
import { canonicalUrl } from "@/config/site";

export const Route = createFileRoute("/franchise")({
  head: () => ({
    meta: [
      { title: "Franchise Pita Libanais | Renseignements" },
      {
        name: "description",
        content:
          "Découvrez les deux cuisines de Pita Libanais à Montréal et contactez la marque pour discuter d’une franchise.",
      },
      { property: "og:title", content: "Franchise Pita Libanais" },
      {
        property: "og:description",
        content: "Discutez de votre projet de franchise avec l’équipe Pita Libanais.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: canonicalUrl("/franchise") },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/franchise") }],
  }),
  component: FranchisePage,
});

function FranchisePage() {
  const { t } = usePPP();
  return (
    <div className="min-h-screen bg-background pb-16 lg:pb-0">
      <PPPHeader />
      <main className="pt-14 lg:pt-24">
        <section className="relative isolate overflow-hidden border-b border-border">
          <img
            src={storefront}
            alt=""
            loading="eager"
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/90 to-background/60" />
          <Reveal className="relative mx-auto max-w-[70rem] px-3 py-14 sm:px-6 sm:py-20">
            <p className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-accent">
              {t("Franchise", "Franchise")}
            </p>
            <h1 className="mt-2 font-display text-5xl uppercase leading-[0.85] sm:text-8xl">
              {t("Bring Pita Libanais to", "Amenez Pita Libanais dans")}
              <br />
              <span className="text-flame">{t("your city", "votre ville")}</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
              {t(
                "Our Montréal kitchens serve shish taouk, shawarma and family meals. Contact us to discuss a franchise.",
                "Nos cuisines montréalaises proposent du shish taouk, du shawarma et des repas à partager. Écrivez-nous pour discuter d’une franchise.",
              )}
            </p>
          </Reveal>
        </section>

        {/* Territory map */}
        <section className="border-y border-border bg-card/40">
          <div className="mx-auto max-w-[80rem] px-3 py-12 sm:px-6 lg:py-16">
            <Reveal>
              <p className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-accent">
                {t("Territory", "Territoire")}
              </p>
              <h2 className="mt-2 font-display text-4xl uppercase leading-[0.88] sm:text-6xl">
                {t(
                  "Our Montréal locations",
                  "Nos succursales à Montréal",
                  "Nuestras sucursales en Montreal",
                )}
              </h2>
            </Reveal>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {openLocations.map((loc) => (
                <li
                  key={loc.id}
                  className="flex items-start gap-2 border border-border bg-background p-4"
                >
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span>
                    {loc.neighborhood}
                    <span className="block text-sm text-muted-foreground">{loc.address}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Inquire */}
        <section className="mx-auto max-w-[40rem] px-3 py-12 sm:px-6 lg:py-16">
          <Reveal>
            <p className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-accent">
              {t("Inquire", "Renseignements")}
            </p>
            <h2 className="mt-2 font-display text-4xl uppercase leading-[0.88] sm:text-5xl">
              {t("Tell us about your market", "Parlez-nous de votre marché")}
            </h2>
          </Reveal>
          <p className="mt-4 text-sm text-muted-foreground">
            {t(
              "In your email, tell us which city or neighbourhood you have in mind.",
              "Dans votre courriel, précisez la ville ou le quartier qui vous intéresse.",
              "Indica en tu correo la ciudad o el barrio que te interesa.",
            )}
          </p>
          <a
            href={`mailto:${PITA_CONTACT_EMAIL}?subject=Franchise`}
            className="mt-4 inline-flex break-all border border-border bg-card px-4 py-3 text-sm font-semibold focus-ppp"
          >
            {PITA_CONTACT_EMAIL}
          </a>
        </section>
      </main>
      <PPPFooter />
      <MobileOrderBar />
      <SearchOverlay />
      <LocationSheet />
      <OrderSheet />
    </div>
  );
}
