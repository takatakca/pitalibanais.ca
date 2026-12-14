import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MenuItemImage } from "./menu-item-image";

describe("server-rendered menu photos", () => {
  const photo = "/menu/clover/1Z3Q6Z3XD36J8-1200.webp";

  it("shows the native image before hydration with the fallback behind it", () => {
    const markup = renderToStaticMarkup(<MenuItemImage src={photo} alt="Chicken" />);
    const image = markup.indexOf("<img");
    expect(image).toBeGreaterThan(markup.indexOf("animate-pulse"));
    expect(markup).toContain("animate-pulse");
    expect(markup).not.toContain("opacity-0");
    expect(markup).not.toContain("srcSet=");
  });

  it("offers both official widths when the caller supplies the layout size", () => {
    const markup = renderToStaticMarkup(<MenuItemImage src={photo} alt="Chicken" sizes="216px" />);
    expect(markup).toContain("/menu/clover/1Z3Q6Z3XD36J8-400.webp 400w");
    expect(markup).toContain(photo + " 1200w");
    expect(markup).toContain('sizes="216px"');
  });

  it("keeps external photographs and missing sources on their existing paths", () => {
    const external = renderToStaticMarkup(
      <MenuItemImage src="https://example.com/photo-1200.webp" alt="Chicken" sizes="216px" />,
    );
    expect(external).not.toContain("400.webp");
    expect(renderToStaticMarkup(<MenuItemImage src={null} alt="Chicken" />)).not.toContain("<img");
  });
});
