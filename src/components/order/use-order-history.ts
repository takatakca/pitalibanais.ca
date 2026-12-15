import { useEffect, useState } from "react";
import { listMyOrders, type OrderView } from "@/lib/orders/orders.functions";

type History = { customerId: string | null; phone: string | null; orders: OrderView[] | "error" };

export function useOrderHistory(customerId: string | null, phone: string | null) {
  const [result, setResult] = useState<History>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    listMyOrders({ data: { customerId, phone } })
      .then(({ orders }) => {
        if (alive) setResult({ customerId, phone, orders });
      })
      .catch(() => {
        if (alive) setResult({ customerId, phone, orders: "error" });
      });
    return () => {
      alive = false;
    };
  }, [customerId, phone, attempt]);

  // Never show a previous account's receipts while the new request is pending.
  const orders =
    result?.customerId === customerId && result.phone === phone ? result.orders : undefined;
  function retry() {
    setResult(undefined);
    setAttempt((n) => n + 1);
  }
  return { orders, retry };
}
