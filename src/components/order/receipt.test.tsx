import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { translate, type TranslationKey } from "@/i18n";
import { matchesReceiptPhone, phoneDigits } from "@/lib/orders/receipt-phone";
import { awaitingPayment, receiptStatus } from "@/lib/orders/receipt-status";
import { OrderLoadState } from "./order-load-state";
import { OrderTimeline } from "./order-timeline";
import { ReceiptAmounts } from "./receipt-amounts";

vi.mock("@/context/ppp-store", () => ({
  usePPP: () => ({
    lang: "fr",
    tr: (key: TranslationKey) => translate("fr", key),
    t: (_: string, fr: string) => fr,
  }),
}));

describe("filtering previously authorized PPP Direct receipts", () => {
  it("handles +1 autofill in either direction and preserves other prefixes", () => {
    expect(phoneDigits("+1 (514) 555-0100")).toBe("5145550100");
    expect(matchesReceiptPhone("(514) 555-0100", "+1 514 555 0100")).toBe(true);
    expect(matchesReceiptPhone("+1 514 555 0100", "5145550100")).toBe(true);
    expect(matchesReceiptPhone("+44 5145550100", "5145550100")).toBe(false);
    expect(matchesReceiptPhone("5145550101", "+1 514 555 0100")).toBe(false);
  });
  it("treats only null as no filter and never matches invalid numbers", () => {
    expect(matchesReceiptPhone(null, null)).toBe(true);
    expect(matchesReceiptPhone(null, "5145550100")).toBe(false);
    for (const input of ["", "bad", "5550100", "9999999999999999"]) {
      expect(matchesReceiptPhone(input, input)).toBe(false);
      expect(matchesReceiptPhone("5145550100", input)).toBe(false);
    }
  });
});

describe("PPP Direct receipts in Canadian dollars", () => {
  const order = {
    orderType: "DELIVERY",
    subtotal: 1000,
    deliveryFee: 300,
    tax: 195,
    tip: 150,
    total: 1645,
  } as const;
  for (const [lang, fee, tip, pending, subtotal] of [
    ["fr", "Frais de livraison", "Pourboire", "À confirmer", "Sous-total"],
    ["en", "Delivery fee", "Tip", "To be confirmed", "Subtotal"],
    ["es", "Gastos de envío", "Propina", "Por confirmar", "Subtotal"],
  ] as const) {
    it(lang + " displays the stored breakdown and labels the history total", () => {
      const html = renderToStaticMarkup(<ReceiptAmounts order={order} lang={lang} />);
      for (const label of [fee, tip, subtotal, "Total"]) expect(html).toContain(label);
      expect(html.match(/\d+[.,]\d{2}/g)?.map((n) => n.replace(",", "."))).toEqual([
        "10.00",
        "3.00",
        "1.95",
        "1.50",
        "16.45",
      ]);
      const card = renderToStaticMarkup(
        <ReceiptAmounts order={{ ...order, total: 1681 }} lang={lang} compact />,
      );
      expect(card).toContain("Total");
      expect(card).toMatch(/16[.,]81/);
      expect(card).not.toMatch(/10[.,]00/);
    });
    it(lang + " separates missing amounts from zero, without guessing a total", () => {
      const unpriced = { ...order, tax: null, total: null };
      const receipt = renderToStaticMarkup(<ReceiptAmounts order={unpriced} lang={lang} />);
      expect(receipt.split(pending)).toHaveLength(3);
      const card = renderToStaticMarkup(<ReceiptAmounts order={unpriced} compact lang={lang} />);
      expect(card).toContain(subtotal);
      expect(card).toMatch(/10[.,]00/);
      expect(card).not.toContain("+");
      const pickup = {
        ...order,
        orderType: "PICKUP",
        subtotal: 0,
        deliveryFee: 0,
        tax: 0,
        tip: 0,
        total: 0,
      } as const;
      const free = renderToStaticMarkup(<ReceiptAmounts order={pickup} lang={lang} />);
      expect(free).not.toContain(fee);
      expect(free).not.toContain(pending);
      expect(free.match(/0[.,]00/g)).toHaveLength(4);
      expect(renderToStaticMarkup(<ReceiptAmounts order={pickup} lang={lang} compact />)).toContain(
        "Total",
      );
    });
  }
});

describe("receipt progress", () => {
  it("does not equate an unpaid checkout session with kitchen acceptance", () => {
    const session = { status: "SUBMITTED", paymentStatus: "UNPAID" } as const;
    expect(awaitingPayment(session)).toBe(true);
    expect(receiptStatus(session, "es")).toBe("Pago pendiente");
    const html = renderToStaticMarkup(<OrderTimeline order={session} />);
    expect(html).toContain("Paiement en attente");
    expect(html).not.toContain("Commande reçue");
    expect(html).not.toContain("<ol");
  });
  it("does not invite payment or poll after cancellation, failure or refund", () => {
    for (const status of ["CANCELLED", "FAILED", "COMPLETED"] as const) {
      expect(awaitingPayment({ status, paymentStatus: "UNPAID" })).toBe(false);
    }
    expect(receiptStatus({ status: "CANCELLED", paymentStatus: "UNPAID" }, "fr")).toBe("Annulée");
    expect(receiptStatus({ status: "SUBMITTED", paymentStatus: "FAILED" }, "en")).toBe(
      "Payment failed",
    );
    expect(receiptStatus({ status: "COMPLETED", paymentStatus: "REFUNDED" }, "es")).toBe(
      "Pago reembolsado",
    );
  });
  it("identifies the current kitchen step for assistive technology", () => {
    const html = renderToStaticMarkup(
      <OrderTimeline order={{ status: "PREPARING", paymentStatus: "PAID" }} />,
    );
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toContain("En préparation");
    expect(html).not.toContain("Prête estimée");
  });
  it("distinguishes a pending read and a retryable failure from an empty history", () => {
    const render = (failed: boolean) =>
      renderToStaticMarkup(<OrderLoadState failed={failed} retry={() => {}} />);
    expect(render(false)).toContain('role="status"');
    expect(render(false)).not.toContain("Aucune commande");
    expect(render(true)).toContain('role="alert"');
    expect(render(true)).toContain("Réessayer");
  });
});
