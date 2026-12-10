import { createFileRoute } from "@tanstack/react-router";
import { DEFAULT_BRAND_ID } from "@/config/brands";
import { PPPHeader } from "@/components/layout/ppp-header";
import { PPPFooter } from "@/components/layout/ppp-footer";
import { MobileOrderBar } from "@/components/layout/mobile-order-bar";
import { LocationSheet } from "@/components/layout/location-sheet";
import { SearchOverlay } from "@/components/search/search-overlay";
import { Hero } from "@/components/home/hero";
import { MostOrdered } from "@/components/home/most-ordered";
import { OffersGrid } from "@/components/home/offers-grid";
import { CategoryExplorer } from "@/components/home/category-explorer";
import { CartPanel } from "@/components/order/cart-panel";
import { Rewards } from "@/components/home/rewards";
import { DealBanner } from "@/components/marketing/deal-banner";
import { StickyOrderCTA } from "@/components/layout/sticky-order-cta";
import { AccountModule } from "@/components/home/account-module";
import { GiftCardBlock } from "@/components/home/gift-card-block";
import { OrderYourWay } from "@/components/home/order-your-way";
import { FreshFromPPP } from "@/components/home/fresh-from-ppp";
import { WhatPeopleSay } from "@/components/home/what-people-say";
import { NeedHelp } from "@/components/home/need-help";
import { LocationsSection } from "@/components/home/locations-section";
import { LocationStrip } from "@/components/home/location-strip";
import { PromoTicker } from "@/components/marketing/promo-ticker";
import { FranchiseCareers } from "@/components/home/franchise-careers";
import { OrderSheet } from "@/components/layout/order-sheet";
import { usePPP } from "@/context/ppp-store";
import { businessJsonLd, pppBusiness } from "@/config/business";
import { canonicalUrl } from "@/config/site";
import { useBrand } from "@/context/brand";
import { currentBrand, currentOrigin } from "@/lib/brand/current";
import { brandJsonLd } from "@/lib/brand/schema";
import { itemForClover } from "@/lib/brand/facts";
import { FranchiseShell } from "@/components/franchise/franchise-shell";
import { BrandStorePage } from "@/components/franchise/brand-store";
import { brandSeo } from "@/lib/brand/facts";
import type { Brand } from "@/config/brands";

/** Home of a franchise domain: the brand's store page, its schema.org and its own canonical address. */
function franchiseHomeHead(brand: Brand) {
  const { title, description } = brandSeo(brand);
  const image = itemForClover(brand.heroItems[0] ?? "")?.image;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: canonicalUrl("/") },
      ...(image ? [{ property: "og:image", content: `${currentOrigin()}${image}` }] : []),
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/") }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(brandJsonLd(brand)) }],
  };
}

export const Route = createFileRoute("/")({
  head: () => {
    const brand = currentBrand();
    return brand.id === DEFAULT_BRAND_ID ? pppHomeHead() : franchiseHomeHead(brand);
  },
  component: Index,
});

function pppHomeHead() {
  const image = itemForClover(currentBrand().heroItems[0] ?? "")?.image;
  return {
    meta: [
      ...(image ? [{ property: "og:image", content: new URL(image, currentOrigin()).href }] : []),
      { title: "Pita Libanais Montréal | Shish taouk et shawarma à NDG et Saint-Léonard" },
      {
        name: "description",
        content:
          "Découvrez les pitas, les assiettes de shish taouk et de shawarma et les repas à partager de Pita Libanais. Retrouvez nos deux adresses à Montréal.",
      },
      {
        property: "og:title",
        content: "Pita Libanais | Notre-Dame-de-Grâce et Saint-Léonard",
      },
      {
        property: "og:description",
        content:
          "Consultez le menu et trouvez nos cuisines du 6280, avenue Somerled et du 5839, rue Jean-Talon Est.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: canonicalUrl("/") },
    ],
    links: [{ rel: "canonical", href: canonicalUrl("/") }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(businessJsonLd()) }],
  };
}

function Index() {
  const brand = useBrand();
  if (brand.id !== DEFAULT_BRAND_ID) {
    return (
      <FranchiseShell>
        <BrandStorePage brand={brand} origin={currentOrigin()} />
      </FranchiseShell>
    );
  }
  return <PPPIndex />;
}

function PPPIndex() {
  return (
    <div id="top" className="min-h-screen bg-background pb-16 lg:pb-0">
      <PromoTicker />
      <PPPHeader />
      <main>
        <Hero />
        <MostOrdered />
        <OffersGrid />
        <DealBanner />
        <CategoryExplorer />
        <OrderYourWay />
        <Rewards />
        <AccountModule />
        <GiftCardBlock />
        <LocationsSection />
        <LocationStrip />
        <WhatPeopleSay />
        {DEFAULT_BRAND_ID === "ppp" && <FreshFromPPP />}
        <NeedHelp />
        <FranchiseCareers />
      </main>
      <PPPFooter />
      <MobileOrderBar />
      <StickyOrderCTA />
      <SearchOverlay />
      <LocationSheet />
      <OrderSheet />
      <CartPanel />
    </div>
  );
}
