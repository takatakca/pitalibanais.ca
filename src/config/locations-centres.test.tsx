import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/locations.index";
import { confirmedCentres, pendingCentresCount } from "@/config/locations-72";

vi.mock("@/components/layout/ppp-header", () => ({ PPPHeader: () => null }));
vi.mock("@/components/layout/ppp-footer", () => ({ PPPFooter: () => null }));
vi.mock("@/components/layout/mobile-order-bar", () => ({ MobileOrderBar: () => null }));
vi.mock("@/components/search/search-overlay", () => ({ SearchOverlay: () => null }));
vi.mock("@/components/layout/location-sheet", () => ({ LocationSheet: () => null }));
vi.mock("@/components/layout/order-sheet", () => ({ OrderSheet: () => null }));
vi.mock("@/config/site", () => ({ canonicalUrl: (path: string) => path }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ params, children }: { params: { slug: string }; children: ReactNode }) => (
    <a href={`/locations/${params.slug}`}>{children}</a>
  ),
}));

const locale = vi.hoisted(() => ({ index: 1 }));
vi.mock("@/context/ppp-store", () => ({
  usePPP: () => ({
    lang: ["en", "fr", "es"][locale.index],
    t: (...values: string[]) => values[locale.index],
  }),
}));

function render(index: number) {
  locale.index = index;
  const Page = Route.options.component!;
  return renderToStaticMarkup(<Page />);
}

function countOf(html: string, needle: string) {
  return html.split(needle).length - 1;
}

describe("/locations — adresses en centres d'achat (version publique)", () => {
  beforeAll(async () => {
    await Route.options.component!.preload?.();
  });

  it("affiche une carte par emplacement confirmé, en français", () => {
    const html = render(1);
    expect(html).toContain("Adresses en centres d&#x27;achat");
    expect(
      countOf(html, 'class="font-display text-xl uppercase leading-tight"'),
    ).toBeGreaterThanOrEqual(confirmedCentres.length);
    for (const c of confirmedCentres) {
      expect(html).toContain(c.postalCode);
    }
  });

  it("marque exactement les adresses non entièrement vérifiées", () => {
    const html = render(1);
    const flagged = confirmedCentres.filter((c) => !c.verified).length;
    expect(flagged).toBe(10);
    expect(countOf(html, "Adresse à confirmer")).toBe(flagged);
  });

  it("existe en anglais et en espagnol", () => {
    expect(render(0)).toContain("Shopping-centre addresses");
    expect(render(2)).toContain("Direcciones en centros comerciales");
  });

  it("n'affiche jamais le nombre d'emplacements en attente ni de marqueur interne", () => {
    const html = render(1).toLowerCase();
    expect(pendingCentresCount).toBe(5);
    for (const marker of [
      /en attente/,
      /\bpending\b/,
      /\btps\b/,
      /\btvq\b/,
      /revenu qu/,
      /ne pas publier/,
    ]) {
      expect(html).not.toMatch(marker);
    }
  });
});
