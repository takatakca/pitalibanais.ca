import { describe, expect, it } from "vitest";
import { receiptMatch } from "@/lib/orders/receipt-match";

describe("authorized PPP Direct receipt selection", () => {
  const first = { id: "real-order-abcde", orderNumber: "PPP-ABCDE" };
  const second = { id: "other-order-fbcde", orderNumber: "PPP-FBCDE" };
  it("matches the receipt number with optional #, case or PPP prefix", () => {
    for (const code of ["# PPP-abcde", "ABCDE", " PPP-ABCDE ", "real-order-abcde"])
      expect(receiptMatch([first, second], code)).toBe(first);
  });
  it("never picks an order by a shared suffix or an ambiguous number", () => {
    for (const code of ["BCDE", "  ", "#", "PPP-XXXXX"])
      expect(receiptMatch([first, second], code)).toBeUndefined();
    expect(
      receiptMatch([first, { ...second, orderNumber: first.orderNumber }], "ABCDE"),
    ).toBeUndefined();
    expect(receiptMatch([], "ABCDE")).toBeUndefined();
  });
});
