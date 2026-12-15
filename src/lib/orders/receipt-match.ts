import type { OrderView } from "./orders.functions";

// Only filter receipts already authorized by listMyOrders. A fragment must
// never select a different order with a coincidentally similar identifier.
export function receiptMatch<T extends Pick<OrderView, "id" | "orderNumber">>(
  orders: T[],
  raw: string,
) {
  const code = raw.trim().replace(/^#\s*/, "").toUpperCase();
  if (!code) return;
  const matches = orders.filter((order) => {
    const number = order.orderNumber?.toUpperCase();
    return (
      order.id.toUpperCase() === code ||
      number === code ||
      (/^[A-Z0-9]{5}$/.test(code) && number === "PPP-" + code)
    );
  });
  return matches.length === 1 ? matches[0] : undefined;
}
