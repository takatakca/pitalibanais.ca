import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { FranchiseShell } from "@/components/franchise/franchise-shell";
import { BrandStorePage } from "@/components/franchise/brand-store";
import { BRANDS, brandOrigin, brandPageUrl, getBrand, type Brand } from "@/config/brands";
import { brandJsonLd } from "@/lib/brand/schema";
import { brandSeo } from "@/lib/brand/facts";
import { currentBrand, currentOrigin } from "@/lib/brand/current";

import { directoryBrand, kitchenLocation, readKitchen } from "@/lib/brand/directory";
import { useBrand } from "@/context/brand";

function findBrand(id: string): Brand | undefined {
  return BRANDS.find((b) => b.id === id && b.id !== "ppp");
}

/**
 * A brand's store page inside any of the group's sites (same cart, same checkout). Its canonical address is the
 * brand's own domain, so search engines index one page per brand.
 */
export const Route = createFileRoute("/marques/$brandId")({
  validateSearch: readKitchen,
  beforeLoad: ({ params, search }) => {
    const site = currentBrand();
    const selected = search.cuisine;
    const listing = findBrand(params.brandId);
    if (site.id === "ppp" && selected) {
      const location = kitchenLocation(selected);
      if (location && (location.lifecycleStatus !== "open" || params.brandId === "ppp"))
        throw redirect({
          to: "/locations/$slug",
          params: { slug: location.slug },
          statusCode: 302,
        });
      if (listing && !directoryBrand(site, listing, selected).kitchens.length)
        throw redirect({ to: "/marques", search: { cuisine: selected }, statusCode: 302 });
    }

    if (params.brandId === "ppp") {
      throw redirect({ href: brandOrigin(getBrand("ppp")) + "/", statusCode: 301 });
    }
    if (!findBrand(params.brandId)) throw notFound();
  },
  head: ({ params, match }) => {
    const listing = findBrand(params.brandId);
    if (!listing) return {};
    const brand = directoryBrand(currentBrand(), listing, match.search.cuisine);
    const { title, description } = brandSeo(brand);
    const canonical = brandPageUrl(brand);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: canonical },
      ],
      links: [{ rel: "canonical", href: canonical }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(brandJsonLd(brand)) }],
    };
  },
  component: BrandPage,
});

function BrandPage() {
  const { brandId } = Route.useParams();
  const { cuisine } = Route.useSearch();
  const site = useBrand();
  const brand = directoryBrand(site, findBrand(brandId)!, cuisine);
  const only = brand.kitchens.length === 1 ? brand.kitchens[0]?.kitchen : undefined;
  return (
    <FranchiseShell pageLocation={site.id === "ppp" && only ? kitchenLocation(only) : undefined}>
      <BrandStorePage brand={brand} origin={currentOrigin()} />
    </FranchiseShell>
  );
}
