/**
 * Real PostgreSQL: the durable Clover order path, with Clover's network mocked.
 * Runs only when PPP_TEST_DATABASE_URL points at a database migrated with db/migrations 0001-0003, as the
 * limited application role (CI database job). Each test uses its own tenant, so rows never collide.
 */
import { createHmac, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { menuItems } from "@/data/menu";
import { resetWebhookReplayForTests } from "@/lib/integration/core/webhook-security";
import { resetCloverCachesForTests } from "@/lib/integration/providers/clover/api.server";
import { handleCloverHostedCheckoutWebhook } from "@/lib/integration/providers/clover/webhook";
import { defaultSelections, toggleChoice } from "@/lib/modifiers";
import { closePppDatabaseForTests, pppDatabasePool, pppTenantId } from "../database.server";
import {
  claimCardCheckout,
  linkCheckoutSession,
  loadDurableOrder,
  persistNewOrder,
  recordUnpaidOutcome,
  recordVerifiedPayment,
  runCloverFulfillment,
} from "../durable-orders.server";
import { toView } from "../orders.functions";
import { resetIdempotencyForTests } from "../idempotency";
import {
  createOrder,
  getOrderById,
  listOrdersOfTakatakCustomer,
  submitOrder,
} from "../order-service";
import { verifiedCheckoutCustomer } from "@/lib/security/guest-identity";
import { resetOrderStoreForTests } from "../order-store.server";
import { withPppTenantTransaction } from "../postgres-transactions.server";

const databaseUrl = process.env["PPP_TEST_DATABASE_URL"];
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

/** A restart: this process forgets every order, idempotency claim and webhook delivery. */
function restart() {
  resetOrderStoreForTests();
  resetIdempotencyForTests();
  resetWebhookReplayForTests();
}

describe.skipIf(!databaseUrl)("durable Clover orders (real PostgreSQL)", () => {
  let session = "";
  let payment = "";
  let cloverOrder = "";
  let paymentHref = "";
  let title = "";
  let printed = 0;
  let titleFailures = 0;
  const calls: string[] = [];

  beforeEach(() => {
    restart();
    resetCloverCachesForTests();
    const id = randomUUID().replace(/-/g, "").slice(0, 12);
    session = `SESSION_${id}`;
    payment = `PAY_${id}`;
    cloverOrder = `ORDER_${id}`;
    paymentHref = `https://checkout.clover.com/pay/${session}`;
    title = "";
    printed = 0;
    titleFailures = 0;
    calls.length = 0;
    vi.stubEnv("DATABASE_URL", databaseUrl!);
    vi.stubEnv("PPP_TENANT_ID", `test_${id}`);
    vi.stubEnv("CLOVER_ENV", "sandbox");
    vi.stubEnv("CLOVER_MERCHANT_ID", "MTEST");
    vi.stubEnv("CLOVER_ECOMM_PRIVATE_KEY", "priv_test");
    vi.stubEnv("CLOVER_WEBHOOK_SECRET", "whsec_test");
    vi.stubEnv("CLOVER_API_TOKEN", "rest_test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const u = String(url);
        calls.push(u);
        const json = (status: number, data: unknown) =>
          new Response(JSON.stringify(data), {
            status,
            headers: { "content-type": "application/json" },
          });
        if (u.includes("/invoicingcheckoutservice/v1/checkouts")) {
          return json(200, { href: paymentHref, checkoutSessionId: session, expirationTime: 1 });
        }
        if (u.includes(`/payments/${payment}`)) {
          return json(200, { id: payment, order: { id: cloverOrder } });
        }
        if (u.includes(`/orders/${cloverOrder}`) && init?.method === "POST") {
          if (titleFailures > 0) {
            titleFailures -= 1;
            return json(500, {});
          }
          title = JSON.parse(String(init.body)).title;
          return json(200, { id: cloverOrder });
        }
        if (u.includes(`/orders/${cloverOrder}`)) {
          return json(200, {
            id: cloverOrder,
            title,
            lineItems: { elements: [{ printed: printed > 0 }] },
          });
        }
        if (u.includes("/print_event")) {
          printed += 1;
          return json(200, { state: "DONE" });
        }
        // Inventory and tax reads: the sandbox falls back to the committed snapshot and Québec taxes.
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

  function newCart() {
    const created = createOrder({
      locationId: "loc-ndg-somerled",
      orderType: "PICKUP",
      lines: [{ itemId: PITA, quantity: 1, notes: "", selections: pitaCombo() }],
      customer: {
        customerId: null,
        takatakCustomerId: null,
        name: "Marie Tremblay",
        phone: "5145550100",
        email: null,
        isGuest: true,
      },
      deliveryAddress: null,
      notes: "",
    });
    if (!created.ok) throw new Error(`order not created: ${created.error.code}`);
    return created.data;
  }

  async function checkout() {
    const created = newCart();
    return { created, submitted: await submitOrder(created.id) };
  }

  it("shares a single checkout for simultaneous submissions of one order", async () => {
    const cart = newCart();
    const results = await Promise.all([submitOrder(cart.id), submitOrder(cart.id)]);
    for (const result of results) {
      expect(result).toMatchObject({
        ok: true,
        data: { id: cart.id, providerOrderId: session, paymentUrl: paymentHref },
      });
    }
    expect(calls.filter((u) => u.includes("/checkouts"))).toHaveLength(1);
  });

  it("preserves the linked session and its verified event after a delayed failure", async () => {
    const { created, submitted } = await checkout();
    expect(submitted.ok).toBe(true);
    await recordUnpaidOutcome({
      ...created,
      status: "FAILED",
      failureCode: "provider_unavailable",
    });
    restart();
    expect(await loadDurableOrder(created.id)).toMatchObject({
      status: "SUBMITTED",
      providerOrderId: session,
      paymentUrl: paymentHref,
    });
    expect(await (await webhook()).json()).toMatchObject({ applied: true, duplicate: false });
    restart();
    expect(await (await webhook()).json()).toMatchObject({ applied: true, duplicate: true });
    expect(printed).toBe(1);
  });

  it("keeps a rejected session out of the receipt even across a restart", async () => {
    paymentHref = "https://checkout.clover.com.evil.example/pay";
    const { created, submitted } = await checkout();
    expect(submitted.ok).toBe(false);
    expect((await getOrderById(created.id))?.paymentUrl ?? null).toBeNull();
    restart();
    expect((await getOrderById(created.id))?.paymentUrl ?? null).toBeNull();
  });

  function webhook(extra: Record<string, unknown> = {}, sessionId = session) {
    const raw = JSON.stringify({
      status: "APPROVED",
      type: "PAYMENT",
      id: payment,
      merchantId: "MTEST",
      data: sessionId,
      ...extra,
    });
    const t = Math.floor(Date.now() / 1000);
    const v1 = createHmac("sha256", "whsec_test").update(`${t}.${raw}`).digest("hex");
    return handleCloverHostedCheckoutWebhook(
      new Request("https://pppmtl.com/api/public/webhooks/clover", {
        method: "POST",
        body: raw,
        headers: { "clover-signature": `t=${t},v1=${v1}` },
      }),
    );
  }

  it("allows one worker to claim a cart, then fences a stalled worker after recovery", async () => {
    const cart = await persistNewOrder(newCart());
    const ids = [randomUUID(), randomUUID()];
    const claims = await Promise.all(ids.map((id) => claimCardCheckout(cart.id, id)));
    expect(claims.filter(Boolean)).toHaveLength(1);
    const first = ids[claims.indexOf(true)]!;
    const replacement = randomUUID();
    expect(await loadDurableOrder(cart.id)).not.toHaveProperty("checkoutAttempt");
    expect(await submitOrder(cart.id)).toMatchObject({ ok: false });
    expect(calls.filter((url) => url.includes("/checkouts"))).toHaveLength(0);

    // Simulate a process exiting without completing the request. No real timer.
    await withPppTenantTransaction(await pppDatabasePool(), pppTenantId(), (client) =>
      client.query(
        "UPDATE ppp.orders SET updated_at = now() - interval '3 minutes' WHERE id = $1",
        [cart.id],
      ),
    );
    expect(await claimCardCheckout(cart.id, replacement)).toBe(true);
    const candidate = { ...cart, providerOrderId: session, paymentUrl: paymentHref };
    await expect(linkCheckoutSession(candidate, first)).rejects.toThrow("durably linked");
    expect(await recordUnpaidOutcome({ ...cart, status: "FAILED" }, first)).toBe(false);
    const linked = await linkCheckoutSession(candidate, replacement);
    expect(linked.status).toBe("SUBMITTED");
    expect(linked).not.toHaveProperty("checkoutAttempt");
    // The local cache still says CREATED, but SQL already owns the session.
    expect(await submitOrder(cart.id)).toMatchObject({
      ok: true,
      data: { paymentUrl: paymentHref },
    });
    expect(calls.filter((url) => url.includes("/checkouts"))).toHaveLength(0);
  });

  it("only exposes the card link for submitted, unpaid card receipts", async () => {
    const { submitted } = await checkout();
    if (!submitted.ok) throw new Error(submitted.error.code);
    const order = submitted.data;
    expect(toView(order).paymentUrl).toBe(paymentHref);
    for (const status of ["CREATED", "FAILED", "CANCELLED", "COMPLETED"] as const) {
      expect(toView({ ...order, status }).paymentUrl).toBeNull();
    }
    expect(toView({ ...order, paymentStatus: "PAID" }).paymentUrl).toBeNull();
    expect(toView({ ...order, paymentMethod: "INTERAC" }).paymentUrl).toBeNull();
  });

  it("reads a payment recorded by another process before resuming a cached checkout", async () => {
    const { created, submitted } = await checkout();
    expect(submitted.ok).toBe(true);
    await recordVerifiedPayment({
      checkoutSessionId: session,
      paymentId: payment,
      deliveryKey: randomUUID(),
      payloadDigest: "a".repeat(64),
      result: "APPROVED",
    });
    expect(await submitOrder(created.id)).toMatchObject({
      ok: true,
      data: { paymentStatus: "PAID", paymentUrl: null },
    });
    expect(calls.filter((url) => url.includes("/checkouts"))).toHaveLength(1);
  });

  it("withholds cached card links if PostgreSQL goes away during a retry", async () => {
    const { created, submitted } = await checkout();
    expect(submitted.ok).toBe(true);
    await closePppDatabaseForTests();
    vi.stubEnv("DATABASE_URL", "postgres://ppp_app:wrong@127.0.0.1:1/pppmtl");
    try {
      expect(await submitOrder(created.id)).toMatchObject({ ok: false });
      expect(await getOrderById(created.id)).toMatchObject({ paymentUrl: null });
      expect(calls.filter((url) => url.includes("/checkouts"))).toHaveLength(1);
    } finally {
      await closePppDatabaseForTests();
    }
  });

  it("stores the order before the redirect and finds it again after a restart", async () => {
    const { created, submitted } = await checkout();
    expect(submitted).toMatchObject({ ok: true, data: { paymentUrl: paymentHref } });

    const stored = await loadDurableOrder(created.id);
    expect(stored).toMatchObject({
      id: created.id,
      status: "SUBMITTED",
      paymentStatus: "UNPAID",
      providerOrderId: session,
      paymentUrl: paymentHref,
    });
    expect(stored?.orderNumber).toMatch(/^PPP-[A-Z0-9]{5}$/);
    expect(stored?.total).toBeGreaterThan(stored?.subtotal ?? 0);

    restart();
    expect(await getOrderById(created.id)).toMatchObject({
      status: "SUBMITTED",
      total: stored?.total,
    });

    // The same cart from the same checkout scope after a restart continues the stored order.
    const again = await checkout();
    expect(again.submitted).toMatchObject({ ok: true, data: { id: created.id } });
    expect(calls.filter((u) => u.includes("/checkouts"))).toHaveLength(1);
  });

  it("records a payment once, titles then prints one ticket, even across restarts and redeliveries", async () => {
    const { created } = await checkout();
    restart();

    const first = await webhook();
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({
      applied: true,
      duplicate: false,
      kitchen: { done: 2, retry: 0, manualReview: 0 },
    });
    expect(title.startsWith("🌐 Site web · PPP-")).toBe(true);
    expect(printed).toBe(1);
    expect(await getOrderById(created.id)).toMatchObject({
      paymentStatus: "PAID",
      status: "ACCEPTED",
      providerPaymentId: payment,
      paymentUrl: null,
    });

    restart();
    expect(await (await webhook()).json()).toMatchObject({ applied: true, duplicate: true });
    // A different body for the same payment is a new delivery, but never a second ticket.
    expect(await (await webhook({ createdTime: 42 })).json()).toMatchObject({ applied: true });
    expect(printed).toBe(1);
  });

  it("acknowledges the payment when Clover is down, then titles and prints on the retry", async () => {
    await checkout();
    titleFailures = 1;
    const first = await webhook();
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ kitchen: { done: 0, retry: 1 } });
    expect(printed).toBe(0);

    restart();
    // Skip the backoff wait.
    await withPppTenantTransaction(await pppDatabasePool(), pppTenantId(), (client) =>
      client.query(
        "UPDATE ppp.fulfillment_outbox SET next_attempt_at = now() WHERE tenant_id = current_setting('ppp.tenant_id', true)",
      ),
    );
    expect(await runCloverFulfillment()).toMatchObject({ done: 2, manualReview: 0 });
    expect(printed).toBe(1);
    expect(await runCloverFulfillment()).toMatchObject({ claimed: 0 });
  });

  it("stores a signed-in TAKATAK customer's order under their account, visible only to them", async () => {
    const sub = `takatak-${randomUUID()}`;
    const created = createOrder({
      locationId: "loc-ndg-somerled",
      orderType: "PICKUP",
      lines: [{ itemId: PITA, quantity: 1, notes: "", selections: pitaCombo() }],
      customer: verifiedCheckoutCustomer(
        {
          customerId: null,
          takatakCustomerId: null,
          name: "Marie Tremblay",
          phone: "5145550100",
          email: "marie@example.com",
          isGuest: true,
        },
        sub,
      ),
      deliveryAddress: null,
      notes: "",
    });
    if (!created.ok) throw new Error(created.error.code);
    expect(await submitOrder(created.data.id)).toMatchObject({ ok: true });
    restart();
    expect((await listOrdersOfTakatakCustomer(sub)).map((o) => o.id)).toEqual([created.data.id]);
    expect(await listOrdersOfTakatakCustomer(`takatak-${randomUUID()}`)).toEqual([]);
  });

  it("ignores a signed payment for a checkout this site never opened", async () => {
    const response = await webhook({}, "SESSION_NOT_FROM_THIS_SITE");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ignored: true });
    expect(calls.filter((u) => u.includes("/payments/"))).toHaveLength(0);
  });

  it("never redirects to a payment page it could not link to the stored order", async () => {
    paymentHref = "https://checkout.clover.com.evil.example/pay";
    const { created, submitted } = await checkout();
    expect(submitted).toMatchObject({ ok: false, error: { code: "provider_unavailable" } });
    expect(await loadDurableOrder(created.id)).toMatchObject({
      status: "FAILED",
      paymentStatus: "UNPAID",
    });

    // "Pay" again with the same cart: a new order, not the failed attempt shown as placed.
    paymentHref = `https://checkout.clover.com/pay/${session}`;
    const retry = await checkout();
    expect(retry.created.id).not.toBe(created.id);
    expect(retry.submitted).toMatchObject({ ok: true, data: { paymentUrl: paymentHref } });
  });

  it("rejects a stale cancellation after another worker links a checkout", async () => {
    const { created, submitted } = await checkout();
    expect(submitted.ok).toBe(true);
    const db = await import("../durable-orders.server");
    const { findClaim } = await import("../idempotency");
    const { cancelOrder } = await import("../order-service");
    // Only the initial read is stale. The conditional write runs on real PostgreSQL.
    const stale = vi.spyOn(db, "loadDurableOrder").mockResolvedValueOnce(created);
    try {
      const result = await cancelOrder(created.id, "changed my mind");
      expect(result).toMatchObject({ ok: false, error: { code: "not_cancellable" } });
    } finally {
      stale.mockRestore();
    }
    expect(findClaim(created.idempotencyKey)).toBe(created.id);
    restart();
    expect(await loadDurableOrder(created.id)).toMatchObject({
      status: "SUBMITTED",
      providerOrderId: session,
      paymentUrl: paymentHref,
    });
    expect(await (await webhook()).json()).toMatchObject({ applied: true, duplicate: false });
    restart();
    expect(await (await webhook()).json()).toMatchObject({ applied: true, duplicate: true });
    expect(printed).toBe(1);
  });

  it("cancels an unlinked order and releases its key only after persistence", async () => {
    const db = await import("../durable-orders.server");
    const { cancelOrder } = await import("../order-service");
    const { findClaim } = await import("../idempotency");
    const cart = await db.persistNewOrder(newCart());
    expect(await cancelOrder(cart.id, "changed my mind")).toMatchObject({
      ok: true,
      data: { status: "CANCELLED", paymentUrl: null },
    });
    expect(findClaim(cart.idempotencyKey)).toBeNull();
    restart();
    expect(await loadDurableOrder(cart.id)).toMatchObject({ status: "CANCELLED" });
    const replacement = await db.persistNewOrder(newCart());
    expect(replacement.id).not.toBe(cart.id);
    expect(calls).toHaveLength(0);
  });

  it("keeps the cart and receipt intact when the cancellation write fails", async () => {
    const db = await import("../durable-orders.server");
    const { cancelOrder } = await import("../order-service");
    const { findClaim } = await import("../idempotency");
    const { getOrder } = await import("../order-store.server");
    const cart = await db.persistNewOrder(newCart());
    const failure = vi.spyOn(db, "recordUnpaidOutcome").mockRejectedValueOnce(new Error("offline"));
    try {
      expect(await cancelOrder(cart.id, "changed my mind")).toMatchObject({
        ok: false,
        error: { code: "provider_unavailable" },
      });
    } finally {
      failure.mockRestore();
    }
    expect(findClaim(cart.idempotencyKey)).toBe(cart.id);
    expect(getOrder(cart.id)?.status).toBe("CREATED");
    expect((await loadDurableOrder(cart.id))?.status).toBe("CREATED");
    expect(calls).toHaveLength(0);
  });

  it("does not cancel a checkout reserved by another worker", async () => {
    const { cancelOrder } = await import("../order-service");
    const cart = await persistNewOrder(newCart());
    const attempt = randomUUID();
    expect(await claimCardCheckout(cart.id, attempt)).toBe(true);
    expect(await cancelOrder(cart.id, "changed my mind")).toMatchObject({
      ok: false,
      error: { code: "not_cancellable" },
    });
    const candidate = { ...cart, providerOrderId: session, paymentUrl: paymentHref };
    expect((await linkCheckoutSession(candidate, attempt)).status).toBe("SUBMITTED");
    expect(calls).toHaveLength(0);
  });

  it("refuses before asking Clover when the database cannot be reached", async () => {
    await closePppDatabaseForTests();
    vi.stubEnv("DATABASE_URL", "postgres://ppp_app:wrong@127.0.0.1:1/pppmtl");
    try {
      const { submitted } = await checkout();
      expect(submitted).toMatchObject({ ok: false, error: { code: "provider_unavailable" } });
      expect(calls.filter((u) => u.includes("/checkouts"))).toHaveLength(0);
      expect((await webhook()).status).toBe(503);
    } finally {
      await closePppDatabaseForTests();
    }
  });
});
