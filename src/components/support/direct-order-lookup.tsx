import { phoneDigits } from "@/lib/orders/receipt-phone";
import { receiptMatch } from "@/lib/orders/receipt-match";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { usePPP } from "@/context/ppp-store";
import { OrderTimeline } from "@/components/order/order-timeline";
import { listMyOrders, type OrderView } from "@/lib/orders/orders.functions";

type Result = "idle" | "invalid" | "pending" | "missing" | "error" | OrderView;

export function DirectOrderLookup() {
  const { t, lang } = usePPP();
  const [result, setResult] = useState<Result>("idle");
  const busy = result === "pending";
  async function lookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const phone = phoneDigits(String(data.get("phone") ?? ""));
    const code = String(data.get("code") ?? "").trim();
    if (phone.length < 10 || phone.length > 15 || code.replace(/^#\s*/, "").length < 4) {
      setResult("invalid");
      return;
    }
    setResult("pending");
    try {
      const { orders } = await listMyOrders({ data: { customerId: null, phone } });
      setResult(receiptMatch(orders, code) ?? "missing");
    } catch {
      setResult("error");
    }
  }
  return (
    <>
      <p className="mt-2 max-w-xl text-sm text-muted-foreground">
        {t(
          "For PPP Direct, use the browser or signed-in account you used at checkout. Enter the phone number and order number from your receipt.",
          "Pour PPP Direct, utilisez le navigateur ou le compte de la commande. Saisissez le téléphone et le numéro de commande indiqués sur le reçu.",
          "Para PPP Direct, usa el navegador o la cuenta con la que hiciste el pedido. Introduce el teléfono y el número de pedido del recibo.",
        )}
      </p>
      <form
        method="post"
        aria-busy={busy}
        onSubmit={lookup}
        onChange={() => setResult("idle")}
        className="mt-5 grid max-w-md gap-3"
      >
        <label className="text-sm">
          {t("Phone number", "Téléphone", "Teléfono")}
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            disabled={busy}
            required
            maxLength={40}
            className="mt-1 block min-h-11 w-full border border-border bg-background px-3 text-base focus-ppp"
          />
        </label>
        <label className="text-sm">
          {t("Order number", "Numéro de commande", "Número de pedido")}
          <input
            name="code"
            autoCapitalize="characters"
            disabled={busy}
            required
            maxLength={128}
            className="mt-1 block min-h-11 w-full border border-border bg-background px-3 text-base focus-ppp"
          />
        </label>
        <button
          type="submit"
          disabled={busy}
          className="press-tap min-h-11 bg-primary font-display text-sm uppercase leading-none text-primary-foreground focus-ppp disabled:opacity-70"
        >
          {busy
            ? t("Checking…", "Recherche…", "Buscando…")
            : t("Check status", "Vérifier l’état", "Ver estado")}
        </button>
      </form>
      <div role="status" className="mt-3 text-sm">
        {result === "invalid" &&
          t(
            "Enter a valid phone number and the order number.",
            "Saisissez un numéro de téléphone valide et le numéro de commande.",
            "Introduce un teléfono válido y el número de pedido.",
          )}
        {result === "missing" &&
          t(
            "No unique receipt found here. Check the number or open your orders.",
            "Impossible d’identifier un seul reçu ici. Vérifiez le numéro ou consultez vos commandes.",
            "No se pudo identificar un único recibo. Revisa el número o consulta tus pedidos.",
          )}
        {result === "error" &&
          t(
            "We couldn’t check the status. Try again or call the restaurant.",
            "Le suivi est indisponible. Réessayez ou appelez le restaurant.",
            "No se pudo consultar el estado. Inténtalo de nuevo o llama al restaurante.",
          )}
        {typeof result === "object" && (
          <div className="my-4 grid gap-3">
            <p className="break-words font-semibold">
              {t("Order", "Commande", "Pedido")} #{result.orderNumber ?? result.id} ·{" "}
              {new Date(result.createdAt).toLocaleString(lang === "es" ? "es" : lang + "-CA")}
            </p>
            <OrderTimeline order={result} />
            <Link
              to="/orders/$orderId"
              params={{ orderId: result.id }}
              className="underline focus-ppp"
            >
              {t("View receipt", "Voir le reçu", "Ver el recibo")}
            </Link>
          </div>
        )}
      </div>
      <Link to="/orders" className="inline-block py-3 text-sm font-semibold underline focus-ppp">
        {t("My orders", "Mes commandes", "Mis pedidos")}
      </Link>
    </>
  );
}
