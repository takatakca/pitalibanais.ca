import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Printer, RefreshCw } from "lucide-react";
import { OrderTimeline } from "@/components/order/order-timeline";
import { usePPP } from "@/context/ppp-store";
import { getOrderById, type OrderView } from "@/lib/orders/orders.functions";
import { statusLabel } from "@/lib/orders/status-mapping";
import { locationById } from "@/config/locations";
import { canonicalUrl } from "@/config/site";

export const Route = createFileRoute("/orders/$orderId")({
  head: ({ params }) => ({
    meta: [
      { title: `Order #${params.orderId} | Pita Libanais` },
      { name: "robots", content: "noindex" },
      { name: "description", content: "View your Pita Libanais order receipt and live status." },
      { property: "og:title", content: `Pita Libanais Order #${params.orderId}` },
      { property: "og:description", content: "Your Pita Libanais order receipt." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: canonicalUrl(`/orders/${params.orderId}`) }],
  }),
  component: OrderReceiptPage,
});

function OrderReceiptPage() {
  const { orderId } = Route.useParams();
  const { lang, t, tr, reorderToCart, clearCart } = usePPP();
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState(false);
  /** A redirect from Clover is not proof of payment: only the signed webhook can mark an order PAID. */
  const [paidReturn, setPaidReturn] = useState(false);
  const clearedPaidCart = useRef(false);

  useEffect(() => {
    setPaidReturn(new URLSearchParams(window.location.search).get("paid") === "1");
  }, []);

  // Preserve the cart unless this is a fresh Clover return AND the server confirms payment.
  // Opening an old paid receipt must not erase a new shopping cart.
  useEffect(() => {
    if (paidReturn && order?.paymentStatus === "PAID" && !clearedPaidCart.current) {
      clearedPaidCart.current = true;
      clearCart();
    }
  }, [paidReturn, order?.paymentStatus, clearCart]);

  useEffect(() => {
    let alive = true;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      getOrderById({ data: { orderId } })
        .then((result) => {
          if (!alive) return;
          if (result.order) {
            setOrder(result.order);
            // Clover confirms a card payment by webhook within seconds; an Interac e-Transfer can take a while.
            const interac = result.order.paymentMethod === "INTERAC";
            if (result.order.paymentStatus === "UNPAID" && tries < (interac ? 240 : 30)) {
              tries += 1;
              timer = setTimeout(load, interac ? 15_000 : 4000);
            }
          } else setError(true);
        })
        .catch(() => {
          if (alive) setError(true);
        });
    };
    load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [orderId]);

  const handleReorder = () => {
    if (!order) return;
    reorderToCart(
      order.items.map((i) => ({
        itemId: i.productId,
        quantity: i.quantity,
        notes: i.notes,
        selections: i.selections,
      })),
    );
  };

  // A missing in-memory order plus ?paid=1 is NOT evidence of payment.
  if (error && paidReturn) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-24 pb-24 sm:px-6 lg:pt-32">
        <div className="border border-primary bg-card p-8 text-center">
          <p className="font-display text-3xl uppercase leading-none">
            {t(
              "Payment verification pending",
              "Vérification du paiement en attente",
              "Verificación del pago pendiente",
            )}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            {t(
              "We couldn't verify this payment here. Keep your Clover receipt, if you received one, and contact the restaurant to confirm your order before pickup. Your cart has been saved.",
              "Nous ne pouvons pas confirmer ce paiement ici. Gardez votre reçu Clover, si vous en avez reçu un, et contactez le restaurant pour confirmer votre commande avant de venir. Votre panier est conservé.",
              "No pudimos verificar el pago aquí. Guarda tu recibo de Clover, si lo recibiste, y contacta al restaurante para confirmar el pedido antes de recogerlo. Tu carrito se conserva.",
            )}
          </p>
          <Link
            to="/support/order"
            className="mt-5 inline-flex items-center gap-2 border border-border px-5 py-3 font-display text-sm uppercase leading-none focus-ppp hover:border-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("Order support", "Soutien aux commandes", "Ayuda con pedidos")}
          </Link>
        </div>
      </main>
    );
  }

  if (error || (!order && !error)) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-24 pb-24 sm:px-6 lg:pt-32">
        <div className="border border-border bg-card p-8 text-center">
          <p className="font-display text-2xl uppercase leading-none">{tr("orders.notFound")}</p>
          <p className="mt-2 text-sm text-muted-foreground">{tr("orders.lookupHint")}</p>
          <Link
            to="/orders"
            className="mt-5 inline-flex items-center gap-2 border border-border px-5 py-3 font-display text-sm uppercase leading-none focus-ppp hover:border-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            {tr("navigation.myOrders")}
          </Link>
        </div>
      </main>
    );
  }

  if (!order) return null;

  const location = locationById(order.locationId);
  const date = new Date(order.createdAt).toLocaleString(
    lang === "fr" ? "fr-CA" : lang === "es" ? "es" : "en-CA",
    { month: "long", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" },
  );

  return (
    <main className="mx-auto max-w-3xl px-4 pt-24 pb-24 sm:px-6 lg:pt-32">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 border border-border px-4 py-2 text-[0.65rem] font-bold uppercase tracking-widest focus-ppp hover:border-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          {tr("navigation.myOrders")}
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 border border-border px-4 py-2 text-[0.65rem] font-bold uppercase tracking-widest focus-ppp hover:border-primary"
        >
          <Printer className="h-4 w-4" />
          {t("Print", "Imprimer", "Imprimir")}
        </button>
      </div>

      <article className="panel-in border border-border bg-card">
        <div className="border-b border-border p-6">
          <p className="font-display text-[0.6rem] uppercase tracking-[0.35em] text-accent">
            {tr("orders.receipt")}
          </p>
          <h1 className="mt-2 font-display text-4xl uppercase leading-none">
            {tr("orders.orderNumber")} #{order.orderNumber ?? order.id}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {statusLabel(order.status, lang)} · {date}
          </p>
          {order.paymentStatus === "PAID" && (
            <p className="mt-2 text-sm text-primary">
              {order.paymentMethod === "INTERAC"
                ? t(
                    "Paid by Interac e-Transfer",
                    "Payée par virement Interac",
                    "Pagado con transferencia Interac",
                  )
                : t(
                    "Paid online with Clover",
                    "Payée en ligne avec Clover",
                    "Pagado en línea con Clover",
                  )}
            </p>
          )}
          {order.paymentStatus === "UNPAID" && order.interac && order.status !== "CANCELLED" && (
            <div className="mt-4 border-2 border-primary p-4 text-sm">
              <p className="font-display text-xl uppercase leading-none">
                {t(
                  `Interac e-Transfer: $${(order.interac.amount / 100).toFixed(2)}`,
                  `Virement Interac : ${(order.interac.amount / 100).toFixed(2).replace(".", ",")} $`,
                  `Transferencia Interac: $${(order.interac.amount / 100).toFixed(2)}`,
                )}
              </p>
              <p className="mt-2">
                {order.interac.status === "requested"
                  ? t(
                      "Pita Libanais sent you the request. Accept it in your bank app or from the email.",
                      "Pita Libanais vous a envoyé la demande. Acceptez-la dans votre application bancaire ou depuis le courriel.",
                      "Pita Libanais te envió la solicitud. Acéptala en tu app bancaria o desde el correo.",
                    )
                  : t(
                      "Pita Libanais is sending you an Interac e-Transfer request by email. Accept it in your bank app.",
                      "Pita Libanais vous envoie une demande de virement Interac par courriel. Acceptez-la dans votre application bancaire.",
                      "Pita Libanais te envía una solicitud de transferencia Interac por correo. Acéptala en tu app bancaria.",
                    )}
              </p>
              {order.interac.payUrl && (
                <a
                  href={order.interac.payUrl}
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-12 items-center justify-center bg-primary px-5 py-3 font-semibold uppercase tracking-wide text-primary-foreground focus-ppp"
                >
                  {t("Pay with Interac", "Payer avec Interac", "Pagar con Interac")}
                </a>
              )}
              <p className="mt-1 text-muted-foreground">
                {t(
                  "We start your order as soon as it is paid. This page updates by itself.",
                  "Nous préparons votre commande dès le paiement reçu. Cette page se met à jour toute seule.",
                  "Preparamos tu pedido en cuanto se pague. Esta página se actualiza sola.",
                )}
              </p>
            </div>
          )}
          {order.paymentStatus === "UNPAID" && !order.interac && (
            <p className="mt-2 text-sm text-muted-foreground">
              {paidReturn
                ? t(
                    "Clover is confirming your payment…",
                    "Clover confirme votre paiement…",
                    "Clover está confirmando tu pago…",
                  )
                : t("Waiting for payment", "En attente du paiement", "Esperando el pago")}
              {!paidReturn && order.paymentUrl && (
                <a href={order.paymentUrl} className="ml-2 underline focus-ppp">
                  {t("Pay now", "Payer maintenant", "Pagar ahora")}
                </a>
              )}
            </p>
          )}
        </div>

        <div className="p-6">
          <OrderTimeline status={order.status} />

          <dl className="mt-6 grid gap-4 border-b border-border pb-6 sm:grid-cols-2">
            <div>
              <dt className="text-[0.6rem] font-bold uppercase tracking-widest text-muted-foreground">
                {t("Name", "Nom", "Nombre")}
              </dt>
              <dd className="mt-1 font-display text-xl uppercase">{order.customerName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-[0.6rem] font-bold uppercase tracking-widest text-muted-foreground">
                {order.orderType === "DELIVERY" ? tr("orders.deliveryTo") : tr("orders.pickupAt")}
              </dt>
              <dd className="mt-1 text-sm text-muted-foreground">
                {order.orderType === "DELIVERY"
                  ? (order.deliveryAddress ?? "—")
                  : (location?.displayName ?? order.locationId)}
              </dd>
            </div>
          </dl>

          <h2 className="mt-6 font-display text-xl uppercase leading-none">{tr("orders.items")}</h2>
          <ul className="mt-3 space-y-3">
            {order.items.map((line, i) => (
              <li key={`${order.id}-${i}`} className="flex justify-between gap-4">
                <div>
                  <p className="font-display text-base uppercase leading-tight">
                    {line.quantity} × {line.name}
                  </p>
                  {line.options.length > 0 && (
                    <p className="text-xs text-muted-foreground">{line.options.join(" · ")}</p>
                  )}
                  {line.notes && <p className="text-xs text-muted-foreground">“{line.notes}”</p>}
                </div>
              </li>
            ))}
          </ul>

          <dl className="mt-6 space-y-2 border-t border-border pt-4">
            <div className="flex justify-between text-sm">
              <dt className="text-muted-foreground">{tr("orders.subtotal")}</dt>
              <dd>${(order.subtotal / 100).toFixed(2)}</dd>
            </div>
            <div className="flex justify-between text-sm">
              <dt className="text-muted-foreground">{tr("orders.tax")}</dt>
              <dd className="text-muted-foreground">
                {t(
                  "Confirmed by the restaurant",
                  "Confirmées par le restaurant",
                  "Confirmados por el restaurante",
                )}
              </dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <dt className="font-display text-xl uppercase leading-none">{tr("orders.total")}</dt>
              <dd className="font-display text-3xl leading-none">
                $
                {order.total !== null
                  ? (order.total / 100).toFixed(2)
                  : `${(order.subtotal / 100).toFixed(2)}+`}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleReorder}
              className="inline-flex items-center gap-2 bg-primary px-5 py-3 font-display text-sm uppercase leading-none text-primary-foreground focus-ppp"
            >
              <RefreshCw className="h-4 w-4" />
              {tr("orders.reorder")}
            </button>
            <Link
              to="/support/order"
              className="inline-flex items-center gap-2 border border-border px-5 py-3 font-display text-sm uppercase leading-none focus-ppp hover:border-primary"
            >
              {tr("help.myOrder")}
            </Link>
          </div>
        </div>
      </article>
    </main>
  );
}
