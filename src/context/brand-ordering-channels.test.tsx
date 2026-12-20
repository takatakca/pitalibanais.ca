import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { BrandId } from "@/config/brands";
import { orderingChannels } from "@/config/external-presence";
import { BrandProvider, useOrderingChannels } from "./brand";

function DeliveryLinks() {
  return (
    <ul>
      {useOrderingChannels("fr").map((channel) => (
        <li key={channel.id}>{channel.orderingUrl}</li>
      ))}
    </ul>
  );
}

function renderLinks(brandId: BrandId) {
  return renderToStaticMarkup(
    <BrandProvider brandId={brandId}>
      <DeliveryLinks />
    </BrandProvider>,
  );
}

describe("delivery links by storefront brand", () => {
  it("omits inactive listings on the default Pita Libanais clone", () => {
    expect(renderLinks("pitalibanais")).toBe("<ul></ul>");
  });

  it("preserves the PPP storefront's configured channels", () => {
    const html = renderLinks("ppp");
    expect(html.match(/<li>/g)).toHaveLength(orderingChannels.length);
    for (const channel of orderingChannels) {
      expect(html).toContain(channel.orderingUrl.replaceAll("&", "&amp;"));
    }
  });
});
