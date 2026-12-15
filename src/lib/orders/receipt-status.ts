import { translate, type Lang } from "@/i18n";
import type { OrderView } from "./orders.functions";
import { statusLabel } from "./status-mapping";

type Receipt = Pick<OrderView, "status" | "paymentStatus">;

// SUBMITTED also describes an unpaid checkout session, before the kitchen receives anything.
export function awaitingPayment(order: Receipt) {
  return (
    order.paymentStatus === "UNPAID" && (order.status === "CREATED" || order.status === "SUBMITTED")
  );
}

export function receiptStatus(order: Receipt, lang: Lang) {
  if (order.paymentStatus === "REFUNDED") return translate(lang, "orders.refunded");
  if (order.status === "CANCELLED") return statusLabel(order.status, lang);
  if (order.paymentStatus === "FAILED") return translate(lang, "orders.paymentFailed");
  if (awaitingPayment(order)) return translate(lang, "orders.waitingPayment");
  return statusLabel(order.status, lang);
}
