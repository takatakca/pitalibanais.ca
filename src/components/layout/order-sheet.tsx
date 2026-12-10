import { useState } from "react";
import { ArrowUpRight, Bike, MapPin, Phone, ShoppingBag, Sparkles, X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { DeliveryAddressSheet } from "@/components/order/delivery-address-sheet";
import { usePPP, useSelectedLocation, useSelectedRestaurantLocation } from "@/context/ppp-store";
import { canOrder, type RestaurantLocation } from "@/config/locations";
import { orderChannels } from "@/lib/channels";
import { useBrand, useOrderingChannels } from "@/context/brand";
import { brandPhone } from "@/config/brands";
import { trackExternalOrder } from "@/lib/analytics";
import { startOrder } from "@/lib/order";

/**
 * "Order your way" — one place that ranks direct ordering above every
 * marketplace, with phone ordering kept as a first-class fallback.
 */
export function OrderSheet({ pageLocation }: { pageLocation?: RestaurantLocation }) {
  const { orderSheetOpen, closeOrderSheet, mode, setMode, openLocationSheet, locationId, t, lang } =
    usePPP();
  const brand = useBrand();
  // PPP's own store links on pppmtl.com; the brand's live store pages on a franchise domain.
  const orderingChannels = useOrderingChannels(lang);
  const location = useSelectedLocation();
  const selected = useSelectedRestaurantLocation();
  const restaurant = pageLocation ?? selected;
  const navigate = useNavigate();
  const [addressOpen, setAddressOpen] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  if (!orderSheetOpen) return null;

  if (!canOrder(restaurant) || restaurant.id !== locationId) {
    return (
      <div className="fixed inset-0 z-[85] flex items-end justify-center bg-background/85 sm:items-center">
        <div
          role="dialog"
          aria-label={restaurant.neighborhood}
          className="w-full max-w-xl bg-card p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl">{restaurant.neighborhood}</h2>
            <button
              onClick={closeOrderSheet}
              aria-label={t("Close", "Fermer", "Cerrar")}
              className="p-3 focus-ppp"
            >
              <X />
            </button>
          </div>
          <p>{restaurant.address}</p>
          {!canOrder(restaurant) && (
            <p className="my-3">
              {t(
                "Online ordering is unavailable at this restaurant.",
                "La commande en ligne est indisponible à cette succursale.",
                "Esta sucursal no acepta pedidos en línea.",
              )}
            </p>
          )}
          {restaurant.phone && (
            <a
              className="my-4 block bg-primary p-3 text-center font-bold text-primary-foreground focus-ppp"
              href={`tel:${restaurant.phone.e164}`}
            >
              {t("Call", "Appeler", "Llamar")} · {restaurant.phone.display}
            </a>
          )}
          <button className="w-full border p-3 focus-ppp" onClick={openLocationSheet}>
            {t("Choose a restaurant", "Choisir une succursale", "Elegir una sucursal")}
          </button>
        </div>
      </div>
    );
  }
  const channels = orderChannels(location, mode);
  const direct = channels.find((c) => c.id === "direct");
  const pppPhone = channels.find((c) => c.id === "phone");
  const phone =
    brand.id === "ppp" ? pppPhone : { ...pppPhone, href: `tel:${brandPhone(brand).e164}` };

  const beginDirect = () => {
    const result = startOrder({ locationId, mode, channel: "direct" });
    if (result.status === "needs-location") {
      closeOrderSheet();
      openLocationSheet();
      return;
    }
    closeOrderSheet();
    void navigate({ to: "/order" });
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center bg-background/85 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-label={t("Order your way", "Commandez à votre façon", "Elige cómo pedir")}
        className="max-h-[90dvh] w-full max-w-xl overflow-y-auto border border-border bg-card promo-in"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-display text-2xl uppercase leading-none">
            {t("Order your way", "Commandez à votre façon", "Elige cómo pedir")}
          </h2>
          <button
            onClick={closeOrderSheet}
            aria-label={t("Close", "Fermer", "Cerrar")}
            className="border border-border p-2 focus-ppp"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-5">
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.3em] text-muted-foreground">
            {t(
              "How would you like your order?",
              "Comment voulez-vous votre commande ?",
              "¿Cómo quieres tu pedido?",
            )}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["pickup", "delivery"] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  if (m === "delivery") setAddressOpen(true);
                }}
                aria-pressed={mode === m}
                className={`lift-btn flex flex-col items-start gap-2 border p-4 text-left focus-ppp ${
                  mode === m ? "border-primary" : "border-border"
                }`}
              >
                {m === "pickup" ? (
                  <ShoppingBag className="h-5 w-5 text-primary" />
                ) : (
                  <Bike className="h-5 w-5 text-primary" />
                )}
                <span className="font-display text-xl uppercase leading-none">
                  {m === "pickup"
                    ? t("Pickup", "Cueillette", "Para recoger")
                    : t("Delivery", "Livraison", "Entrega")}
                </span>
                <span className="text-[0.65rem] leading-snug text-muted-foreground">
                  {m === "pickup"
                    ? t(
                        "Pick it up at the counter.",
                        "Ramassez au comptoir.",
                        "Recoge en el mostrador.",
                      )
                    : t(
                        "Brought to your door.",
                        "Livrée à votre porte.",
                        "La llevamos a tu puerta.",
                      )}
                </span>
              </button>
            ))}
          </div>

          <button
            onClick={() => (mode === "delivery" ? setAddressOpen(true) : openLocationSheet())}
            className="mt-2 flex w-full items-center gap-2 border border-dashed border-border px-4 py-2.5 text-left text-[0.62rem] font-bold uppercase tracking-widest text-muted-foreground focus-ppp"
          >
            <MapPin className="h-3.5 w-3.5 text-primary" />
            <span className="truncate">
              {mode === "delivery"
                ? address
                  ? `${t("Delivering to", "Livraison à", "Entrega a")} · ${address}`
                  : t("Add a delivery address", "Ajouter une adresse", "Añadir una dirección")
                : (location?.name ??
                  t("Choose a location", "Choisir un emplacement", "Elegir un local"))}
            </span>
          </button>

          <button
            onClick={beginDirect}
            className="mt-4 flex w-full items-center justify-between bg-primary px-5 py-4 text-left focus-ppp"
            style={{ boxShadow: "var(--shadow-glow)" }}
          >
            <span>
              <span className="block font-display text-2xl uppercase leading-none text-primary-foreground">
                {t(
                  "Order direct with Pita Libanais",
                  "Commander chez Pita Libanais",
                  "Pedir en Pita Libanais",
                )}
              </span>
              <span className="mt-1 block text-xs uppercase tracking-widest text-primary-foreground/80">
                {restaurant.neighborhood} · {restaurant.address}
              </span>
            </span>
            <Sparkles className="h-5 w-5 shrink-0 text-primary-foreground" />
          </button>
          {direct?.href === null && (
            <p className="mt-2 text-xs uppercase tracking-widest text-muted-foreground">
              {t(
                "Direct checkout opens in the Pita Libanais menu below.",
                "Choisissez vos plats dans le menu Pita Libanais.",
                "Elige tus platos en el menú de Pita Libanais.",
              )}
            </p>
          )}

          {phone?.href && (
            <a
              href={phone.href}
              className="mt-3 flex items-center gap-3 border border-border px-5 py-3.5 focus-ppp hover:border-primary"
            >
              <Phone className="h-4 w-4 text-primary" />
              <span className="font-display text-lg uppercase leading-none">
                {t("Call the restaurant", "Appeler le restaurant", "Llamar al restaurante")}
              </span>
            </a>
          )}

          {orderingChannels.length > 0 && (
            <>
              <p className="mt-6 text-[0.65rem] font-bold uppercase tracking-[0.3em] text-muted-foreground">
                {t(
                  "Or order with a delivery app",
                  "Ou commandez avec une app de livraison",
                  "O pide con una aplicación de entrega",
                )}
              </p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                {orderingChannels.map((c) => (
                  <li key={c.id}>
                    <a
                      href={c.orderingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackExternalOrder(c.id)}
                      aria-label={`${c.labelEn} — ${c.name}`}
                      className="press-tap group flex h-full flex-col gap-3 border border-border p-3 transition-all hover:-translate-y-0.5 hover:border-primary focus-ppp"
                    >
                      <img
                        src={c.logo ?? ""}
                        alt={c.name}
                        className="h-8 w-auto self-start transition-transform group-hover:-translate-y-0.5"
                      />
                      <span className="flex items-center gap-1 text-[0.6rem] font-bold uppercase tracking-widest text-muted-foreground">
                        {c.name}
                        <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
      <DeliveryAddressSheet
        open={addressOpen}
        onClose={() => setAddressOpen(false)}
        onConfirm={(summary) => setAddress(summary)}
      />
    </div>
  );
}
