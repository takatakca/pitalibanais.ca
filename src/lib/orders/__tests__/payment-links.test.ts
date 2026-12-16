import { describe, expect, it } from "vitest";
import { safeCloverCheckoutUrl } from "../payment-links";

describe("customer-facing Clover checkout destination", () => {
  it("keeps genuine HTTPS Clover payment links", () => {
    expect(safeCloverCheckoutUrl("https://checkout.clover.com/pay/SESSION1")).toBe(
      "https://checkout.clover.com/pay/SESSION1",
    );
    expect(safeCloverCheckoutUrl("https://www.clover.com/pay/abc")).toBe(
      "https://www.clover.com/pay/abc",
    );
  });

  it("does not render attacker-controlled or misleading receipt payment links", () => {
    for (const input of [
      null,
      undefined,
      42,
      "",
      "javascript:alert(1)",
      "data:text/html,unsafe",
      "http://checkout.clover.com/pay/SESSION1",
      "https://checkout.clover.com.evil.example/pay",
      "https://clover.com@evil.example/pay",
      "https://user:password@checkout.clover.com/pay",
      "https://evil.example/pay",
      "/checkout",
      "https://checkout.clover.com/" + "p".repeat(2100),
    ]) {
      expect(safeCloverCheckoutUrl(input), String(input)).toBeNull();
    }
  });
});
