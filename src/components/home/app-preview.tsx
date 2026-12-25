import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Smartphone } from "lucide-react";
import { usePPP } from "@/context/ppp-store";
import { backendEnabled } from "@/lib/customer/repositories";
import { menuRepository } from "@/lib/menu-repository";
import { localizedName } from "@/lib/search";
import { formatPrice } from "@/lib/cart";
import { MenuImage } from "@/components/menu/menu-item-image";
import { ItemSheet } from "@/components/order/item-sheet";
import type { MenuItem } from "@/data/menu";

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

export function AppMenu() {
  const { locationId, lang, t } = usePPP();
  const items = menuRepository.getPopularItems(locationId, 3);
  const [selected, setSelected] = useState<MenuItem | null>(null);
  const [install, setInstall] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    const available = (event: Event) => {
      event.preventDefault();
      setInstall(event as InstallPrompt);
    };
    const installed = () => setInstall(null);
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section
      id="app"
      aria-labelledby="app-menu-title"
      className="border-y border-border bg-card/40"
    >
      <div className="mx-auto grid max-w-[110rem] items-center gap-6 px-3 py-10 sm:px-6 lg:grid-cols-2 lg:py-16">
        <div>
          <h2
            id="app-menu-title"
            className="font-display text-4xl uppercase leading-none sm:text-6xl"
          >
            {t("PPP on your phone", "PPP sur votre téléphone", "PPP en tu teléfono")}
          </h2>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            {t(
              "Choose a dish to see its options and price.",
              "Choisissez un plat pour voir ses options et son prix.",
              "Elige un plato para ver sus opciones y su precio.",
            )}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to="/menu"
              className="press-tap cta-glow inline-flex items-center bg-primary px-5 py-3 font-display text-lg uppercase text-primary-foreground focus-ppp"
            >
              {t("View full menu", "Voir le menu complet", "Ver el menú completo")}
            </Link>
            {install && (
              <button
                type="button"
                onClick={() => {
                  setInstall(null);
                  void install.prompt().catch(() => undefined);
                }}
                className="inline-flex items-center gap-2 border border-border px-4 py-3 focus-ppp"
              >
                <Smartphone aria-hidden className="h-4 w-4" />
                {t("Install PPP", "Installer PPP", "Instalar PPP")}
              </button>
            )}
            {backendEnabled && (
              <Link
                to="/account/sign-up"
                className="inline-flex items-center border border-border px-4 py-3 focus-ppp"
              >
                {t("Create account", "Créer un compte", "Crear una cuenta")}
              </Link>
            )}
          </div>
        </div>
        <ul className="w-full max-w-md divide-y divide-border border border-border bg-card">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setSelected(item)}
                className="flex w-full items-center gap-3 p-3 text-left hover:bg-secondary focus-ppp"
              >
                <MenuImage src={item.image} alt="" variant="thumbnail" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display leading-tight">
                    {localizedName(item, lang)}
                  </span>
                  <span className="text-sm text-muted-foreground">{formatPrice(item.price)}</span>
                </span>
                <ChevronRight aria-hidden className="h-4 w-4 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <ItemSheet item={selected} onClose={() => setSelected(null)} onSelectItem={setSelected} />
    </section>
  );
}
