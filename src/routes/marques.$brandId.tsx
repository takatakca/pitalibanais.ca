import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { FranchiseShell } from "@/components/franchise/franchise-shell";
import { BrandStorePage } from "@/components/franchise/brand-store";
import { BRANDS, brandOrigin, type Brand, DEFAULT_BRAND_ID } from "@/config/brands";
import { brandJsonLd } from "@/lib/brand/schema";
import { brandSeo } from "@/lib/brand/facts";
import { currentOrigin } from "@/lib/brand/current";

function findBrand(id: string): Brand | undefined {
  return BRANDS.find((b) => b.id === id && b.id !== DEFAULT_BRAND_ID);
}

/**
 * A brand's store page inside any of the group's sites (same cart, same checkout). Its canonical address is the
 * brand's own domain, so search engines index one page per brand.
 */
export const Route = createFileRoute("/marques/$brandId")({
  beforeLoad: ({ params }) => {
    // One brand per site: sister-brand storefronts are not served here, and the default brand is "/".
    if (params.brandId === DEFAULT_BRAND_ID || DEFAULT_BRAND_ID !== "ppp") {
      throw redirect({ href: "/", statusCode: 301 });
    }
    if (!findBrand(params.brandId)) throw notFound();
  },
  head: ({ params }) => {
    const brand = findBrand(params.brandId);
    if (!brand) return {};
    const { title, description } = brandSeo(brand);
    const canonical = `${brandOrigin(brand)}/`;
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
  const brand = findBrand(brandId)!;
  return (
    <FranchiseShell>
      <BrandStorePage brand={brand} origin={currentOrigin()} />
    </FranchiseShell>
  );
}
