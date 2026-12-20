import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Lang } from "@/data/menu";
import { menuRepository } from "@/lib/menu-repository";
import { canAddCartLine } from "@/lib/cart";
import { ItemSheet } from "./item-sheet";

let lang: Lang = "en";
let locationId: string | null = null;

vi.mock("@/context/ppp-store", () => ({
  usePPP: () => ({
    lang,
    locationId,
    isFavourite: () => false,
    t: (en: string, fr: string, es = en) => ({ en, fr, es })[lang],
  }),
}));

beforeEach(() => {
  lang = "en";
  locationId = null;
});

const messages = [
  ["en", "This item is currently unavailable online.", "Back to menu"],
  ["fr", "Cet article est indisponible en ligne pour le moment.", "Retour au menu"],
  ["es", "Este artículo no está disponible en línea por el momento.", "Volver al menú"],
] as const;

describe("Order links to retained menu items", () => {
  it.each(messages)("shows a single exit for unavailable items in %s", (locale, notice, back) => {
    lang = locale;
    for (const id of ["clean-water", "cheesecake-chocolat-chips", "service-traiteur-noel"]) {
      const item = menuRepository.getItem(id)!;
      // Exercise the real retained deep-link item, not a test-only forced unavailable copy.
      expect(item.isAvailable, id).toBe(false);
      for (const selectedLocation of [null, "loc-ndg-somerled"]) {
        locationId = selectedLocation;
        expect(canAddCartLine(item, 1, {}, selectedLocation), id).toBe(false);
        const html = renderToStaticMarkup(<ItemSheet item={item} onClose={vi.fn()} />);
        expect(html, id).toContain(notice);
        expect(html).toContain(back);
        expect(html).toContain('role="dialog"');
        expect(html).toContain('aria-describedby="');
        expect(html.match(/<button\b/g)).toHaveLength(1);
        expect(html).not.toMatch(/<textarea|<input|\$\d/);
      }
    }
  });

  it("does not offer an item outside the selected kitchen", () => {
    locationId = "other-kitchen";
    const item = menuRepository.getItem("7up");
    const html = renderToStaticMarkup(<ItemSheet item={item} onClose={vi.fn()} />);
    expect(html).toContain("Back to menu");
    expect(html).not.toContain("Add to order");
  });

  it("still lets a customer order an available item", () => {
    const item = menuRepository.getItem("7up");
    const html = renderToStaticMarkup(<ItemSheet item={item} onClose={vi.fn()} />);
    expect(html).toContain("Add to order");
    expect(html).toContain("Increase quantity");
    expect(html).not.toContain("Back to menu");
  });

  it("preserves a separate phone-only kitchen for available items", () => {
    locationId = "other-kitchen";
    const item = menuRepository.getItem("7up");
    const alternative = { note: "Phone only", href: "#phone", label: "Call" };
    const html = renderToStaticMarkup(
      <ItemSheet item={item} onClose={vi.fn()} orderAlternative={alternative} />,
    );
    expect(html).toContain("Phone only");
    expect(html).not.toContain("Add to order");
  });
});
