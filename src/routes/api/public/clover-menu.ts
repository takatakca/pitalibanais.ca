/** Only the active site's menu is public. Checkout keeps its own unfiltered provider cache. */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/clover-menu")({
  server: {
    handlers: {
      GET: async () => {
        const { fetchLiveInventory } =
          await import("@/lib/integration/providers/clover/api.server");
        const { publicInventory } =
          await import("@/lib/integration/providers/clover/public-inventory");
        const inventory = await fetchLiveInventory();
        if (!inventory) {
          return new Response("Live Clover menu unavailable", {
            status: 503,
            headers: { "Cache-Control": "no-store" },
          });
        }
        return new Response(`${JSON.stringify(publicInventory(inventory), null, 1)}\n`, {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=300",
            "X-Robots-Tag": "noindex, nofollow",
          },
        });
      },
    },
  },
});
