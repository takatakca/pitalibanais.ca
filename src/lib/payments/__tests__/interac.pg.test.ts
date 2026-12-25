/**
 * Interac on real PostgreSQL as the limited role: two tablets tapping "Paid" at once send ONE Clover order, and a
 * restart loses nothing. Runs only with PPP_TEST_DATABASE_URL (CI database job).
 */
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { menuItems } from "@/data/menu";
import { resetCloverCachesForTests } from "@/lib/integration/providers/clover/api.server";
import { defaultSelections, toggleChoice } from "@/lib/modifiers";
import { resetIdempotencyForTests } from "@/lib/orders/idempotency";
import { createOrder, submitOrder, validateOrder } from "@/lib/orders/order-service";
import { resetOrderStoreForTests } from "@/lib/orders/order-store.server";
import { closePppDatabaseForTests } from "@/lib/orders/database.server";
import {
  loadDurableOrder,
  persistNewOrder,
  recordInteracPending,
} from "@/lib/orders/durable-orders.server";
import { cancelInterac, markInteracPaid, markInteracRequested } from "../interac.server";

const PITA = "pita-wrap-mixte-shish-taouk-shawarma";

function pitaCombo() {
  const groups = menuItems.find((i) => i.id === PITA)!.modifierGroups!;
  const group = (label: RegExp) => groups.find((g) => label.test(g.labelFr))!;
  const pick = (label: RegExp, choice: RegExp) =>
    group(label).choices.find((c) => choice.test(c.labelFr))!.id;
  let s = defaultSelections(groups);
  s = toggleChoice(s, group(/^Choix pita/), pick(/^Choix pita/, /^pita$/i));
  s = toggleChoice(s, group(/^Sauce incluse/), pick(/^Sauce incluse/, /ail/i));
  s = toggleChoice(s, group(/^Trio/), pick(/^Trio/, /^petite frite \+ pepsi$/i));
  return s;
}

const request = (over: Record<string, unknown> = {}) => ({
  locationId: "loc-ndg-somerled",
  orderType: "PICKUP" as const,
  lines: [{ itemId: PITA, quantity: 2, notes: "", selections: pitaCombo() }],
  customer: {
    customerId: null,
    takatakCustomerId: null,
    name: "Marie Tremblay",
    phone: "(514) 555-0100",
    email: "marie@example.com",
    isGuest: true,
  },
  deliveryAddress: null,
  notes: "",
  tip: 300,
  paymentMethod: "interac" as const,
  ...over,
});

const databaseUrl = process.env["PPP_TEST_DATABASE_URL"];

describe.skipIf(!databaseUrl)("Interac e-Transfer on PostgreSQL", () => {
  let calls: string[];

  beforeEach(() => {
    resetOrderStoreForTests();
    resetIdempotencyForTests();
    resetCloverCachesForTests();
    calls = [];
    vi.stubEnv("DATABASE_URL", databaseUrl!);
    vi.stubEnv("PPP_TENANT_ID", `test_${randomUUID().slice(0, 12)}`);
    vi.stubEnv("CLOVER_ENV", "sandbox");
    vi.stubEnv("CLOVER_MERCHANT_ID", "MTEST");
    vi.stubEnv("CLOVER_ECOMM_PRIVATE_KEY", "priv_test");
    vi.stubEnv("CLOVER_WEBHOOK_SECRET", "whsec_test");
    vi.stubEnv("CLOVER_API_TOKEN", "rest_test");
    vi.stubEnv("INTERAC_REQUESTS_ENABLED", "true");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const u = String(url);
        calls.push(`${init?.method ?? "GET"} ${u}`);
        const json = (status: number, data: unknown) =>
          new Response(JSON.stringify(data), {
            status,
            headers: { "content-type": "application/json" },
          });
        if (u.endsWith("/v3/merchants/MTEST/orders") && init?.method === "POST") {
          // Slow enough that both taps are in flight together.
          await new Promise((r) => setTimeout(r, 50));
          return json(200, { id: "CLOVERORDER1" });
        }
        if (u.includes("bulk_line_items")) return json(200, { elements: [] });
        if (u.includes("/print_event")) return json(200, { state: "DONE" });
        return json(401, {});
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  afterAll(async () => {
    await closePppDatabaseForTests();
  });

  it("lets only one worker announce Interac and never overwrites an existing request", async () => {
    const made = createOrder(request());
    if (!made.ok) throw new Error(made.error.code);
    const cart = await persistNewOrder(made.data);
    const pending = {
      ...cart,
      status: "SUBMITTED" as const,
      providerStatus: "awaiting_interac",
      total: 1600,
      interac: {
        status: "awaiting_request" as const,
        amount: 1600,
        lines: [],
        updatedAt: new Date().toISOString(),
      },
    };
    const results = await Promise.all([
      recordInteracPending(pending),
      recordInteracPending(pending),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await markInteracRequested(cart.id, "Test")).toMatchObject({ ok: true });
    expect(await recordInteracPending(pending)).toBe(false);
    expect(await loadDurableOrder(cart.id)).toMatchObject({
      interac: { status: "requested", amount: 1600 },
    });
    expect(calls).toHaveLength(0);
  });

  it("never sends a cancelled Interac receipt to the kitchen on a late paid tap", async () => {
    const { cancelOrder } = await import("@/lib/orders/order-service");
    const made = createOrder(request());
    if (!made.ok) throw new Error(made.error.code);
    const cart = await persistNewOrder(made.data);
    expect(
      await recordInteracPending({
        ...cart,
        status: "SUBMITTED",
        providerStatus: "awaiting_interac",
        total: 1600,
        interac: {
          status: "awaiting_request",
          amount: 1600,
          lines: [],
          updatedAt: new Date().toISOString(),
        },
      }),
    ).toBe(true);
    expect(await cancelOrder(cart.id, "changed my mind")).toMatchObject({
      ok: true,
      data: { status: "CANCELLED", interac: { status: "cancelled", amount: 1600 } },
    });
    resetOrderStoreForTests();
    expect((await markInteracRequested(cart.id, "Test")).ok).toBe(false);
    expect((await markInteracPaid(cart.id, "Test")).ok).toBe(false);
    expect(await loadDurableOrder(cart.id)).toMatchObject({
      status: "CANCELLED",
      paymentStatus: "UNPAID",
      providerStatus: "interac_cancelled",
      interac: { status: "cancelled", amount: 1600 },
    });
    expect(calls).toHaveLength(0);
  });

  it("releases the tablet-cancelled receipt without letting a retry report success", async () => {
    const made = createOrder(request());
    if (!made.ok) throw new Error(made.error.code);
    const id = made.data.id;
    expect((await submitOrder(id)).ok).toBe(true);
    const afterPricing = calls.length;
    expect((await cancelInterac(id, "Test")).ok).toBe(true);
    expect((await submitOrder(id)).ok).toBe(false);
    const retry = createOrder(request());
    if (!retry.ok) throw new Error(retry.error.code);
    expect(retry.data.id).not.toBe(id);
    // Use the original key even if the five-minute clock bucket changed.
    const replacement = await persistNewOrder({
      ...retry.data,
      idempotencyKey: made.data.idempotencyKey,
    });
    expect(replacement.id).toBe(retry.data.id);
    expect((await loadDurableOrder(id))?.status).toBe("CANCELLED");
    expect(calls).toHaveLength(afterPricing);
  });

  it.each(["manual", "sending", "ACTC", "PDNG", "ACSP"])(
    "refuses a stale guest cancellation during a %s request",
    async (state) => {
      const db = await import("@/lib/orders/durable-orders.server");
      const { cancelOrder } = await import("@/lib/orders/order-service");
      const made = createOrder(request());
      if (!made.ok) throw new Error(made.error.code);
      const id = made.data.id;
      const placed = await submitOrder(id);
      if (!placed.ok) throw new Error(placed.error.code);
      const afterPricing = calls.length;
      if (state === "manual") {
        expect((await markInteracRequested(id, "Test")).ok).toBe(true);
      } else {
        const at = new Date().toISOString();
        const result = await db.mutateStoredInterac(id, (current) => ({
          ok: true,
          interac: {
            ...current.interac!,
            status: state === "sending" ? "awaiting_request" : "requested",
            bmo: { status: state, messageId: "test", endToEndId: id, updatedAt: at, sentAt: at },
          },
        }));
        expect(result.ok).toBe(true);
        expect((await cancelInterac(id, "Test")).ok).toBe(false);
      }
      const stale = vi.spyOn(db, "loadDurableOrder").mockResolvedValueOnce(placed.data);
      try {
        expect(await cancelOrder(id, "stale")).toMatchObject({
          ok: false,
          error: { code: "not_cancellable" },
        });
      } finally {
        stale.mockRestore();
      }
      expect((await loadDurableOrder(id))?.status).toBe("SUBMITTED");
      expect(calls).toHaveLength(afterPricing);
    },
  );

  it("holds a late settlement on a cancelled bank request for review without printing", async () => {
    const { mutateStoredInterac } = await import("@/lib/orders/durable-orders.server");
    const { applyBmoStatus } = await import("../bmo/requests.server");
    const made = createOrder(request());
    if (!made.ok) throw new Error(made.error.code);
    const id = made.data.id;
    expect((await submitOrder(id)).ok).toBe(true);
    const afterPricing = calls.length;
    const at = new Date().toISOString();
    const result = await mutateStoredInterac(id, (current) => ({
      ok: true,
      interac: {
        ...current.interac!,
        bmo: { status: "CANC", messageId: "test", endToEndId: id, updatedAt: at, sentAt: at },
      },
    }));
    expect(result.ok).toBe(true);
    expect((await cancelInterac(id, "Test")).ok).toBe(true);
    expect(
      await applyBmoStatus({
        endToEndId: id,
        status: "ACSC",
        amountCents: result.ok ? result.order.interac!.amount : null,
        reason: null,
        gatewayUrl: null,
      }),
    ).toBe("held");
    expect((await loadDurableOrder(id))?.status).toBe("CANCELLED");
    expect(calls).toHaveLength(afterPricing);
  });

  it("stores the unpaid order, survives a restart, and sends one ticket for two simultaneous Paid taps", async () => {
    const made = createOrder(request());
    if (!made.ok) throw new Error(made.error.code);
    const submitted = await submitOrder(made.data.id);
    expect(submitted).toMatchObject({ ok: true });
    resetOrderStoreForTests();

    expect(await loadDurableOrder(made.data.id)).toMatchObject({
      paymentMethod: "INTERAC",
      paymentStatus: "UNPAID",
      interac: { status: "awaiting_request" },
    });
    expect(await markInteracRequested(made.data.id, "Ali")).toMatchObject({ ok: true });

    const results = await Promise.all([
      markInteracPaid(made.data.id, "Ali"),
      markInteracPaid(made.data.id, "Sam"),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(
      calls.filter((c) => c.startsWith("POST") && c.endsWith("/v3/merchants/MTEST/orders")),
    ).toHaveLength(1);
    expect(calls.filter((c) => c.includes("/print_event"))).toHaveLength(1);

    resetOrderStoreForTests();
    expect(await loadDurableOrder(made.data.id)).toMatchObject({
      paymentStatus: "PAID",
      status: "ACCEPTED",
      interac: { status: "sent_to_kitchen", cloverOrderId: "CLOVERORDER1", printed: true },
    });
  });
});
