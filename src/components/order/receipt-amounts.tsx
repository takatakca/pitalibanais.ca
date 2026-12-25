import { htmlLangFor, translate, type Lang } from "@/i18n";
import type { OrderView } from "@/lib/orders/orders.functions";

type Amounts = Pick<OrderView, "subtotal" | "tax" | "deliveryFee" | "tip" | "total" | "orderType">;

/** Only show historical amounts from the order, never today's prices or tax rates. */
export function ReceiptAmounts({
  order,
  lang,
  compact = false,
}: {
  order: Amounts;
  lang: Lang;
  compact?: boolean;
}) {
  const cad = new Intl.NumberFormat(htmlLangFor(lang), { style: "currency", currency: "CAD" });
  const amount = (cents: number | null) =>
    cents == null ? translate(lang, "orders.pendingAmount") : cad.format(cents / 100);
  if (compact) {
    return (
      <p className="mt-3 font-display text-base leading-none text-accent">
        {translate(lang, order.total == null ? "orders.subtotal" : "orders.total")}{" "}
        {amount(order.total ?? order.subtotal)}
      </p>
    );
  }

  function row(label: string, cents: number | null) {
    return (
      <div className="flex flex-wrap justify-between gap-x-3 text-sm">
        <dt className="text-muted-foreground">{label}</dt>
        <dd className="tabular-nums">{amount(cents)}</dd>
      </div>
    );
  }
  return (
    <dl className="mt-6 space-y-2 border-t border-border pt-4">
      {row(translate(lang, "orders.subtotal"), order.subtotal)}
      {(order.orderType === "DELIVERY" || order.deliveryFee > 0) &&
        row(translate(lang, "orders.deliveryFee"), order.deliveryFee)}
      {row(translate(lang, "orders.tax"), order.tax)}
      {row(translate(lang, "orders.tip"), order.tip)}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-border pt-3">
        <dt className="font-display text-xl uppercase leading-none">
          {translate(lang, "orders.total")}
        </dt>
        <dd className="font-display text-2xl leading-none tabular-nums">{amount(order.total)}</dd>
      </div>
    </dl>
  );
}
