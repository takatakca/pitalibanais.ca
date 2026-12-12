/** Lightweight server liveness endpoint for Coolify. No secrets, order details, or credentials are exposed.
 * A 200 here proves the TanStack/Nitro request handler is reachable, NOT that Clover is configured.
 */
import { createFileRoute } from "@tanstack/react-router";

declare const __PPP_BUILD_COMMIT__: string | null;

export const Route = createFileRoute("/healthz")({
  server: {
    handlers: {
      GET: async () => {
        // Coolify can supply the deployed revision only to the running container.
        const runtime = process.env["SOURCE_COMMIT"]?.trim();
        const commit =
          __PPP_BUILD_COMMIT__ ?? (runtime && /^[a-f0-9]{40}$/i.test(runtime) ? runtime : null);
        return Response.json(
          { status: "ok", service: "pitalibanais", commit },
          {
            headers: {
              "Cache-Control": "no-store",
              "X-Robots-Tag": "noindex, nofollow",
            },
          },
        );
      },
    },
  },
});
