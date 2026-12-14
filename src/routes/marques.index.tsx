import { createFileRoute, redirect } from "@tanstack/react-router";
import { FranchiseShell } from "@/components/franchise/franchise-shell";
import { KitchenView } from "@/components/franchise/brand-store";
import { KITCHENS, defaultKitchen, type KitchenId } from "@/config/brands";
import { useBrand } from "@/context/brand";
import { currentBrand, currentOrigin } from "@/lib/brand/current";
import { brandsInKitchen } from "@/lib/brand/facts";
import { kitchenListJsonLd } from "@/lib/brand/schema";
import { canonicalUrl } from "@/config/site";
import { directoryKitchens, kitchenLocation, readKitchen } from "@/lib/brand/directory";

/** Every restaurant of a kitchen in one list (?cuisine=ndg | st-leonard | hochelaga). */
export const Route = createFileRoute("/marques/")({
  validateSearch: readKitchen,
  beforeLoad: ({ search }) => {
    if (
      currentBrand().id === "ppp" &&
      search.cuisine &&
      !directoryKitchens(currentBrand()).includes(search.cuisine)
    ) {
      const location = kitchenLocation(search.cuisine);
      if (location)
        throw redirect({
          to: "/locations/$slug",
          params: { slug: location.slug },
          statusCode: 302,
        });
    }
  },
  head: ({ match }) => {
    const kitchen: KitchenId = defaultKitchen(currentBrand(), match.search.cuisine);
    const k = KITCHENS[kitchen];
    const title = `Tous nos restaurants · ${k.labelFr}, Montréal`;
    const description = `Consultez les menus, les heures et les options de commande des restaurants de ${k.area} au ${k.street}, ${k.city}.`;
    const page = canonicalUrl(
      kitchen === defaultKitchen(currentBrand()) ? "/marques" : "/marques?cuisine=" + kitchen,
    );
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: page },
      ],
      links: [{ rel: "canonical", href: page }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(
            kitchenListJsonLd(
              currentOrigin(),
              brandsInKitchen(kitchen),
              k.labelFr,
              page,
              currentBrand().id === "ppp" ? kitchen : undefined,
            ),
          ),
        },
      ],
    };
  },
  component: KitchenPage,
});

function KitchenPage() {
  const { cuisine } = Route.useSearch();
  const site = useBrand();
  const kitchen = defaultKitchen(site, cuisine);
  return (
    <FranchiseShell pageLocation={site.id === "ppp" ? kitchenLocation(kitchen) : undefined}>
      <KitchenView kitchen={kitchen} options={directoryKitchens(site)} />
    </FranchiseShell>
  );
}
