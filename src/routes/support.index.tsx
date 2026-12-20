import { useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LifeBuoy, MapPin, MessageCircleQuestion, Phone } from "lucide-react";
import { AskPPP } from "@/components/support/ask-ppp";
import { SupportRouter } from "@/components/support/support-router";
import { usePPP, useSelectedRestaurantLocation } from "@/context/ppp-store";
import { canonicalUrl } from "@/config/site";
import { useBrand } from "@/context/brand";
import { currentBrand } from "@/lib/brand/current";

export const Route = createFileRoute("/support/")({
  head: () => {
    if (currentBrand().id === "pitalibanais") {
      const title = "Aide et soutien | Pita Libanais";
      const description =
        "Comment joindre Pita Libanais et où obtenir de l’aide pour une commande.";
      const url = canonicalUrl("/support");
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
        { title: "Support | PPP Pizzeria Montréal" },
        {
          name: "description",
          content:
            "Get help with a PPP order — routed to the right place whether you ordered directly, by phone, or through Uber Eats, DoorDash or SkipTheDishes.",
        },
        { property: "og:title", content: "PPP Support" },
        {
          property: "og:description",
          content: "Find help for PPP Direct, phone and delivery app orders.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: canonicalUrl("/support") },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl("/support") }],
    };
  },
  component: SupportIndexPage,
});

function SupportIndexPage() {
  return useBrand().id === "pitalibanais" ? <PitaLibanaisSupport /> : <SharedSupportIndexPage />;
}

function PitaLibanaisSupport() {
  const { t } = usePPP();

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 pb-12 pt-24 sm:px-6">
      <h1 className="font-display text-4xl uppercase sm:text-6xl">
        {t("Pita Libanais support", "Aide Pita Libanais", "Ayuda de Pita Libanais")}
      </h1>
      <p className="max-w-xl text-muted-foreground">
        {t(
          "If you ordered through a delivery app, open your order in the same app for tracking and support. For restaurant questions, see the phone number and hours for each location.",
          "Si vous avez commandé avec une application de livraison, ouvrez votre commande dans cette application pour le suivi et l’aide. Pour toute question au restaurant, consultez le numéro et les heures de chaque succursale.",
          "Si pediste por una aplicación de entrega, abre tu pedido allí para consultar su estado o pedir ayuda. Para preguntas al restaurante, consulta el teléfono y el horario de cada local.",
        )}
      </p>
      <div className="flex flex-wrap gap-4">
        <Link to="/contact" className="inline-flex min-h-11 items-center font-semibold underline">
          {t("Contact a location", "Joindre une succursale", "Contactar con un local")}
        </Link>
        <Link to="/menu" className="inline-flex min-h-11 items-center font-semibold underline">
          {t("View the menu", "Voir le menu", "Ver el menú")}
        </Link>
      </div>
    </main>
  );
}

function SharedSupportIndexPage() {
  const { t } = usePPP();
  const routerRef = useRef<HTMLDivElement | null>(null);
  const location = useSelectedRestaurantLocation();
  function goToSupport() {
    routerRef.current?.focus({ preventScroll: true });
    routerRef.current?.scrollIntoView({ block: "start" });
  }

  return (
    <main className="pt-14 lg:pt-24">
      {/* Editorial hero — restaurant brand energy, not documentation software */}
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-card/60 to-background">
        <div className="mx-auto max-w-[80rem] px-3 py-10 sm:px-6 sm:py-16">
          <p className="flex items-center gap-1.5 font-display text-[0.6rem] uppercase tracking-[0.35em] text-accent">
            <LifeBuoy className="h-3.5 w-3.5" />
            {t("PPP support", "Aide PPP", "Ayuda de PPP")}
          </p>
          <h1 className="mt-2 max-w-2xl font-display text-4xl uppercase leading-[0.9] sm:text-7xl">
            {t("How can we", "Comment pouvons-nous", "¿Cómo podemos")}
            <br />
            <span className="text-flame">{t("help?", "vous aider?", "ayudarte?")}</span>
          </h1>
          <p className="mt-3 max-w-lg text-sm text-muted-foreground">
            {t(
              "Choose where you placed your order and what you need help with. We’ll show you who to contact.",
              "Indiquez où vous avez commandé et le problème rencontré pour savoir qui joindre.",
              "Indica dónde hiciste tu pedido y qué pasó para saber a quién contactar.",
            )}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={goToSupport}
              className="press-tap inline-flex items-center gap-2 bg-primary px-5 py-3 font-display text-sm uppercase tracking-widest text-primary-foreground focus-ppp"
            >
              {t("Start support", "Commencer", "Obtener ayuda")}
            </button>
            <Link
              to="/faq"
              className="press-tap inline-flex items-center gap-2 border border-border px-5 py-3 font-display text-sm uppercase tracking-widest hover:border-primary focus-ppp"
            >
              <MessageCircleQuestion className="h-4 w-4" />
              {t("Browse FAQ", "Voir la FAQ", "Preguntas frecuentes")}
            </Link>
            {location.lifecycleStatus === "open" && location.phone && (
              <a
                href={`tel:${location.phone.e164}`}
                className="press-tap inline-flex items-center gap-2 border border-border px-5 py-3 font-display text-sm uppercase tracking-widest hover:border-primary focus-ppp"
              >
                <Phone className="h-4 w-4" />
                {t("Call PPP", "Appeler PPP", "Llamar a PPP")}
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[80rem] gap-4 px-3 py-6 sm:px-6 sm:py-10 lg:grid-cols-2 lg:gap-6">
        <AskPPP onEscalate={goToSupport} />
        <div ref={routerRef} tabIndex={-1} className="scroll-mt-28 focus-ppp">
          <SupportRouter />
        </div>
      </div>

      <section className="border-t border-border bg-card/40">
        <div className="mx-auto max-w-[80rem] px-3 py-6 sm:px-6 sm:py-10">
          <p className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-accent">
            {t("Good to know", "Bon à savoir", "Información útil")}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="border border-border bg-background p-4">
              <p className="font-display text-sm uppercase leading-tight">
                {t("Contact PPP", "Joindre PPP", "Contactar con PPP")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t(
                  "For PPP Direct or phone orders, or questions about the menu and restaurants.",
                  "Pour les commandes PPP Direct ou par téléphone et les questions sur le menu et les succursales.",
                  "Para pedidos de PPP Direct o por teléfono y preguntas sobre el menú o las sucursales.",
                )}
              </p>
            </div>
            <div className="border border-border bg-background p-4">
              <p className="font-display text-sm uppercase leading-tight">
                {t(
                  "Contact the delivery app",
                  "Joindre la plateforme de livraison",
                  "Contactar con la plataforma de entrega",
                )}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t(
                  "Order tracking, courier issues, cancellations and refunds for anything ordered on Uber Eats, DoorDash or SkipTheDishes.",
                  "Pour le suivi, les problèmes de livraison, les annulations et les remboursements de commandes passées sur Uber Eats, DoorDash ou Skip.",
                  "Para seguimiento, problemas de entrega, cancelaciones y reembolsos de pedidos hechos en Uber Eats, DoorDash o Skip.",
                )}
              </p>
            </div>
          </div>
          <Link
            to="/contact"
            className="mt-4 inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-accent underline focus-ppp"
          >
            <MapPin className="h-3.5 w-3.5" />
            {t(
              "Find a location’s phone number",
              "Trouver le numéro d’une succursale",
              "Buscar el teléfono de una sucursal",
            )}
          </Link>
        </div>
      </section>
    </main>
  );
}
