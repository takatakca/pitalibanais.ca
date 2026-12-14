import { describe, expect, it, vi } from "vitest";
import { mobilePlace } from "@/lib/mobile/mobile-orders.server";
import { toView } from "../orders.functions";
import { withoutPaymentLinks } from "../payment-links";
import type { InternalOrder } from "../types";

const gatewayUrl = "https://gateway.interac.ca/pay/abc";
const now = "2026-12-10T12:00:00Z";
const bmo = {
  endToEndId: "1",
  messageId: "2",
  status: "ACTC",
  sentAt: now,
  updatedAt: now,
  gatewayUrl,
};
const interac = { amount: 1150, status: "requested" as const, lines: [], updatedAt: now, bmo };
const receipt: InternalOrder = {
  id: "ord_interac12345",
  orderNumber: "PPP-12345",
  customerId: null,
  locationId: "loc-ndg-somerled",
  provider: "clover",
  providerLocationId: null,
  orderType: "PICKUP",
  items: [],
  subtotal: 1000,
  tax: 150,
  total: 1150,
  status: "SUBMITTED",
  paymentStatus: "UNPAID",
  paymentMethod: "INTERAC",
  providerStatus: "awaiting_interac",
  providerOrderId: null,
  idempotencyKey: "test",
  customer: {
    customerId: null,
    takatakCustomerId: null,
    name: "Test",
    email: null,
    phone: null,
    isGuest: true,
  },
  deliveryAddress: null,
  notes: "",
  failureCode: null,
  createdAt: now,
  updatedAt: now,
  interac,
};

vi.mock("../order-service", () => ({
  validateOrder: () => ({ valid: true, errors: [] }),
  createOrder: () => ({ ok: true, data: receipt }),
  submitOrder: async () => ({ ok: false, error: { code: "provider_unavailable" } }),
}));

describe("Interac receipt links", () => {
  it("only exposes a matching, outstanding request confirmed by BMO", () => {
    expect(toView(receipt).interac?.payUrl).toBe(gatewayUrl);
    const changes: Partial<InternalOrder>[] = [
      { status: "CREATED" },
      { status: "FAILED" },
      { status: "CANCELLED" },
      { paymentStatus: "PAID" },
      { paymentStatus: "REFUNDED" },
      { paymentMethod: "CARD" },
      { total: 1200 },
      { interac: { ...interac, status: "awaiting_request" } },
      { interac: { ...interac, status: "cancelled" } },
      { interac: { ...interac, error: "mismatch" } },
    ];
    for (const change of changes) {
      expect(toView({ ...receipt, ...change }).interac?.payUrl).toBeNull();
    }
    for (const status of ["sending", "error", "ACSP", "ACSC", "ACCC", "RJCT", "CANC", "unknown"]) {
      const request = { ...interac, bmo: { ...bmo, status } };
      expect(toView({ ...receipt, interac: request }).interac?.payUrl).toBeNull();
    }
  });

  it("refuses misleading or invalid destinations", () => {
    for (const url of [
      "http://gateway.interac.ca/pay",
      "https://gateway.interac.ca.example.org/pay",
      "https://interac.ca@evil.example/pay",
      "https://user:password@gateway.interac.ca/pay",
      "https://gateway.interac.ca:8443/pay",
      "javascript:alert(1)",
      "/pay",
      gatewayUrl + "x".repeat(2048),
    ]) {
      const request = { ...interac, bmo: { ...bmo, gatewayUrl: url } };
      expect(toView({ ...receipt, interac: request }).interac?.payUrl).toBeNull();
    }
  });

  it("strips both payment URLs without changing the stored receipt", () => {
    const cached = { ...receipt, paymentUrl: "https://checkout.clover.com/pay/1" };
    const fallback = withoutPaymentLinks(cached);
    expect(fallback.paymentUrl).toBeNull();
    expect(fallback.interac?.bmo?.gatewayUrl).toBeNull();
    expect(toView(fallback).interac?.payUrl).toBeNull();
    expect(cached.paymentUrl).toContain("clover");
    expect(cached.interac?.bmo?.gatewayUrl).toBe(gatewayUrl);
  });

  it("does not return a cached link when a phone submission fails", async () => {
    vi.stubEnv("PPP_ORDER_ACCESS_SECRET", "s".repeat(40));
    try {
      const result = await mobilePlace({ customer: receipt.customer }, "app:device");
      expect(result).toMatchObject({ ok: false, order: { interac: { payUrl: null } } });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
