/** Lightweight liveness endpoint for Coolify.
 * Base /healthz never touches PostgreSQL. Operators may request /healthz?deep=1
 * for a cached, read-only catalog readiness check. No secrets, order rows,
 * customer data or credential values are exposed.
 */
import { createFileRoute } from "@tanstack/react-router";

declare const __PPP_BUILD_COMMIT__: string | null;

function releaseCommit(): string | null {
  const runtime = process.env["SOURCE_COMMIT"]?.trim();
  return __PPP_BUILD_COMMIT__ ?? (runtime && /^[a-f0-9]{40}$/i.test(runtime) ? runtime : null);
}

const headers = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export const Route = createFileRoute("/healthz")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const commit = releaseCommit();
        const deep = new URL(request.url).searchParams.get("deep") === "1";
        if (!deep) {
          return Response.json({ status: "ok", service: "pitalibanais", commit }, { headers });
        }

        const { productionDatabaseReadiness } =
          await import("@/lib/orders/production-readiness.server");
        const database = await productionDatabaseReadiness();
        const status = database.ready ? "ok" : "degraded";
        return Response.json(
          {
            status,
            service: "pitalibanais",
            commit,
            deep: true,
            database,
            productionCertification: "not_proved",
            remainingExternalEvidence: [
              "backup_restore",
              "clover_payment_reconciliation",
              "signed_webhook_replay",
              "refund",
              "physical_print_recovery",
              "smtp_receipt_delivery",
            ],
          },
          { status: database.ready ? 200 : 503, headers },
        );
      },
    },
  },
});
