/**
 * PPP ORDER SERVICE — SERVER ONLY.
 *
 * The single place an order is validated, created, submitted, cancelled and
 * read. The browser never talks to a provider; it talks to server functions,
 * which talk to this service, which talks to an adapter.
 *
 * Trust boundary: the client sends product ids and quantities, never prices.
 * Every price, subtotal and tax figure is rebuilt here from the verified menu.
 *
 * Nothing here fakes success. With no provider connected, submitOrder marks the
 * order FAILED with a human reason instead of inventing an order number.
 */

import { randomUUID } from "node:crypto";
import { restaurantLocations } from "@/config/locations";
import { mappingForLocation } from "@/config/integration-locations";
import { menuRepository } from "@/lib/menu-repository";
import { checkSelections, chosenOptions } from "@/lib/modifiers";
import type { IntegrationProviderId } from "@/lib/integration/core/contracts";
import { logIntegrationEvent } from "@/lib/integration/core/logging";
import { cloverCheckoutConfigured } from "@/lib/integration/providers/clover/config.server";
import { DELIVERY_FEE_CENTS, deliversTo, postalCodeOf, websiteDeliveryAt } from "@/config/delivery";
import { isValidTip } from "@/lib/pricing";
import { interacRequestsEnabled } from "@/lib/payments/interac-config.server";
import { durableOrderStoreConfigured } from "./database.server";
import type { ProviderOrderAdapter } from "./provider-order-adapter";
import { orderError, orderFailure, type OrderErrorCode, type OrderResult } from "./errors";
import { claimOrderKey, deriveIdempotencyKey, releaseOrderKey } from "./idempotency";
import { withoutPaymentLinks as cachedSummary } from "./payment-links";
import { orderToUniversalDraft } from "./order-mapping";
import { validateOrderDraft, type ValidationReport } from "./validation";
import {
  applyStatus,
  findOrderByProviderId,
  getOrder as readOrder,
  listAllOrders,
  listOrdersForCustomer,
  saveOrder,
  updateOrder,
} from "./order-store.server";
import {
  computeSubtotal,
  type InternalOrder,
  type OrderCustomer,
  type OrderDraft,
  type OrderItem,
  type OrderStatus,
  type OrderType,
} from "./types";

/** What checkout submits — ids and quantities only, never money. */
export interface CheckoutRequest {
  locationId: string;
  orderType: OrderType;
  lines: Array<{
    itemId: string;
    quantity: number;
    notes: string;
    /** `{ [modifierGroupId]: choiceId }` */
    selections: Record<string, string>;
  }>;
  customer: OrderCustomer;
  deliveryAddress: string | null;
  notes: string;
  /** Cents. The server checks it; it is never taxed. */
  tip?: number;
  /** Card on Clover's page (default) or an Interac e-Transfer request. */
  paymentMethod?: "card" | "interac";
}

const toCents = (dollars: number | null): number | null =>
  dollars === null ? null : Math.round(dollars * 100);

/**
 * TanStack's generic inputValidator type does not validate runtime JSON.
 * Fail closed before touching fields that are otherwise assumed to be arrays,
 * strings or nested customer objects. Monetary authority stays on the server.
 */
function hasCheckoutPayloadShape(value: unknown): value is CheckoutRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const input = value as Partial<CheckoutRequest>;
  const limitedText = (field: unknown, max: number) =>
    field == null || (typeof field === "string" && field.length <= max);
  if (
    typeof input.locationId !== "string" ||
    input.locationId.length > 128 ||
    !Array.isArray(input.lines) ||
    input.lines.length > 100 ||
    !input.customer ||
    typeof input.customer !== "object" ||
    Array.isArray(input.customer) ||
    !limitedText(input.customer.name, 120) ||
    !limitedText(input.customer.phone, 40) ||
    !limitedText(input.customer.email, 254) ||
    !limitedText(input.deliveryAddress, 500) ||
    !limitedText(input.notes, 480) ||
    (input.tip != null && !isValidTip(input.tip)) ||
    (input.paymentMethod != null &&
      input.paymentMethod !== "card" &&
      input.paymentMethod !== "interac")
  ) {
    return false;
  }
  return input.lines.every(
    (line) =>
      !!line &&
      typeof line === "object" &&
      typeof line.itemId === "string" &&
      line.itemId.length <= 128 &&
      typeof line.quantity === "number" &&
      limitedText(line.notes, 240) &&
      (line.selections == null ||
        (typeof line.selections === "object" &&
          !Array.isArray(line.selections) &&
          Object.keys(line.selections).length <= 100)),
  );
}

/**
 * Rebuild priced items from the verified catalog. Unknown ids are dropped; a line whose options break the
 * item's rules (a required choice missing, too many, an option it does not offer) counts as dropped too.
 */
function buildItems(request: CheckoutRequest): {
  items: OrderItem[];
  dropped: number;
  unavailable: number;
} {
  const items: OrderItem[] = [];
  let dropped = 0;
  let unavailable = 0;

  request.lines.forEach((line, index) => {
    const item = menuRepository.getItem(line.itemId);
    if (!item) {
      dropped += 1;
      return;
    }
    // getItems(locationId) returns ONLY currently available products. Building
    // an availability map from that filtered list cannot detect sold-out items.
    // Enforce BOTH inventory availability and per-store catalog membership here.
    if (!item.isAvailable || !item.locationIds.includes(request.locationId)) {
      unavailable += 1;
      return;
    }
    // Never round a malformed quantity up into a paid order or exceed Clover's 50-unit limit.
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
      dropped += 1;
      return;
    }
    const groups = item.modifierGroups ?? [];
    const selections = line.selections ?? {};
    if (!checkSelections(groups, selections).ok) {
      dropped += 1;
      return;
    }
    const modifiers = chosenOptions(groups, selections).flatMap(({ group, choices }) =>
      choices.map((choice) => ({
        groupId: group.id,
        choiceId: choice.id,
        providerModifierId: null,
        label: `${group.labelEn}: ${choice.labelEn}`,
        priceDelta: toCents(choice.priceDelta),
      })),
    );

    items.push({
      lineId: `${line.itemId}:${index}`,
      productId: item.id,
      providerProductId: item.cloverItemId ?? null,
      name: item.nameEn,
      quantity: line.quantity,
      unitPrice: toCents(item.price),
      modifiers,
      notes: (line.notes ?? "").slice(0, 240),
    });
  });

  return { items, dropped, unavailable };
}

/**
 * Which engine takes this store's orders, and its store reference. Clover needs no store id in the code: the
 * merchant comes from the server environment, so the store counts as connected once the Clover keys are set.
 */
function routeFor(locationId: string): {
  provider: IntegrationProviderId;
  providerLocationId: string | null;
} {
  const mapping = mappingForLocation(locationId);
  if (!mapping) return { provider: "local", providerLocationId: null };
  if (mapping.orderingProvider === "clover") {
    return {
      provider: "clover",
      providerLocationId: cloverCheckoutConfigured(locationId) ? mapping.internalId : null,
    };
  }
  return { provider: mapping.orderingProvider, providerLocationId: mapping.providerLocationId };
}

function toDraft(request: CheckoutRequest, items: OrderItem[]): OrderDraft {
  return {
    locationId: request.locationId,
    orderType: request.orderType,
    items,
    customer: request.customer,
    deliveryAddress: request.orderType === "DELIVERY" ? request.deliveryAddress : null,
    notes: (request.notes ?? "").slice(0, 480),
    tip: request.tip ?? 0,
    paymentMethod: request.paymentMethod === "interac" ? "INTERAC" : "CARD",
  };
}

/** Website delivery: from a delivering store, to a served postal-code area (config/delivery.ts). */
function deliveryCheck(request: CheckoutRequest): OrderErrorCode | null {
  if (request.orderType !== "DELIVERY") return null;
  if (!websiteDeliveryAt(request.locationId)) return "unsupported_order_type";
  if (!request.deliveryAddress?.trim()) return "missing_address";
  return deliversTo(postalCodeOf(request.deliveryAddress)) ? null : "outside_delivery_area";
}

/** 1 — VALIDATE. Pure inputs in, human errors out. */
export function validateOrder(request: CheckoutRequest): ValidationReport {
  if (!hasCheckoutPayloadShape(request)) {
    return { valid: false, errors: [orderError("menu_changed")] };
  }
  const { items, dropped, unavailable } = buildItems(request);
  const draft = toDraft(request, items);
  const location = restaurantLocations.find((l) => l.id === request.locationId);

  const route = routeFor(request.locationId);
  const report = validateOrderDraft(draft, {
    locationKnown: Boolean(location),
    locationMapped: Boolean(route.providerLocationId),
  });
  const errors = [...report.errors];
  if (unavailable > 0 && !errors.some((e) => e.code === "item_unavailable")) {
    errors.push(orderError("item_unavailable"));
  }
  if (dropped > 0 && !errors.some((e) => e.code === "menu_changed")) {
    errors.push(orderError("menu_changed"));
  }
  // Clover takes pickup, and delivery only where the website delivers; reject anything else
  // before an order id, payment session, or guest grant is created.
  const delivery =
    route.provider === "clover" &&
    request.orderType !== "PICKUP" &&
    request.orderType !== "DELIVERY"
      ? "unsupported_order_type"
      : route.provider === "clover"
        ? deliveryCheck(request)
        : null;
  if (delivery && !errors.some((e) => e.code === delivery)) errors.push(orderError(delivery));
  // Interac: switched on, and an e-mail to send the request to.
  if (request.paymentMethod === "interac") {
    if (route.provider !== "clover" || !interacRequestsEnabled()) {
      errors.push(orderError("interac_unavailable"));
    } else if (!request.customer.email?.trim()) {
      errors.push(orderError("missing_email"));
    }
  }
  return { valid: errors.length === 0, errors };
}

/** 2 — CREATE. An internal order exists before any provider is contacted. */
export function createOrder(
  request: CheckoutRequest,
  checkoutScope = "",
): OrderResult<InternalOrder> {
  // Validate the runtime shape before dereferencing user-provided JSON.
  const report = validateOrder(request);
  if (!report.valid) {
    const first = report.errors[0];
    return { ok: false, error: first ?? orderError("menu_changed") };
  }

  const { items } = buildItems(request);
  const draft = toDraft(request, items);

  // The scope is generated server-side from an HttpOnly browser cookie for live checkout.
  // Without it, two guests placing identical orders could be assigned the same receipt.
  const idempotencyKey = checkoutScope
    ? `${deriveIdempotencyKey(draft)}:${checkoutScope}`
    : deriveIdempotencyKey(draft);
  // Opaque unpredictable ids: a timestamp must never double as a receipt authorization secret.
  const existingId = claimOrderKey(idempotencyKey, `ord_${randomUUID().replace(/-/g, "")}`);
  const existing = existingId.fresh ? null : readOrder(existingId.orderId);
  if (existing) return { ok: true, data: existing };

  const route = routeFor(request.locationId);
  const now = new Date().toISOString();

  const order: InternalOrder = {
    id: existingId.orderId,
    orderNumber: null,
    customerId: request.customer.customerId,
    locationId: request.locationId,
    providerLocationId: route.providerLocationId,
    provider: route.provider,
    orderType: request.orderType,
    items,
    subtotal: computeSubtotal(items),
    tax: null,
    total: null,
    // Clover orders are paid online on Clover's page before the kitchen gets them.
    paymentStatus: route.provider === "clover" ? "UNPAID" : "PAY_AT_RESTAURANT",
    tip: draft.tip ?? 0,
    deliveryFee: request.orderType === "DELIVERY" ? DELIVERY_FEE_CENTS : 0,
    paymentMethod: draft.paymentMethod ?? "CARD",
    status: "CREATED",
    providerStatus: null,
    providerOrderId: null,
    idempotencyKey,
    customer: request.customer,
    deliveryAddress: draft.deliveryAddress,
    notes: draft.notes,
    failureCode: null,
    createdAt: now,
    updatedAt: now,
  };

  saveOrder(order);
  logIntegrationEvent({
    provider: order.provider,
    eventType: "order.created",
    status: "processed",
    payloadReference: order.id,
    detail: `${order.orderType} · ${order.items.length} lines`,
  });
  return { ok: true, data: order };
}

async function adapterFor(order: InternalOrder): Promise<ProviderOrderAdapter | null> {
  // Owner retired UrbanPiper. Food Hub is not yet linked with signed, durable
  // first-party order transmission; no fallback third-party transport is allowed.
  if (order.provider !== "clover") return null;
  const { cloverOrderSubmitAdapter } = await import("@/lib/integration/providers/clover/orders");
  return cloverOrderSubmitAdapter;
}

/** Clover orders live in PostgreSQL when DATABASE_URL is set; other providers stay in memory. */
function isDurable(order: InternalOrder): boolean {
  return order.provider === "clover" && durableOrderStoreConfigured();
}

const durableOrders = () => import("./durable-orders.server");

async function fail(
  order: InternalOrder,
  code: OrderErrorCode,
): Promise<OrderResult<InternalOrder>> {
  const failed = updateOrder(order.id, { status: "FAILED", failureCode: code, paymentUrl: null });
  // Every failure here happens before a payment page reaches the customer, so "Pay" again is a new order.
  releaseOrderKey(order.idempotencyKey, order.id);
  if (failed && isDurable(failed)) {
    // Best effort: a stored order that never got a payment page cannot be paid either way.
    await (await durableOrders()).recordUnpaidOutcome(failed).catch(() => undefined);
  }
  logIntegrationEvent({
    provider: order.provider,
    eventType: "order.submit_failed",
    status: "error",
    payloadReference: order.id,
    detail: code,
  });
  return orderFailure(code);
}

// One in-flight request for a given server-generated order id in this process.
// Other processes coordinate in PostgreSQL, without keeping connections open during I/O.
const submissions = new Map<string, Promise<OrderResult<InternalOrder>>>();

export async function submitOrder(
  orderId: string,
  options: { returnTo?: "web" | "app" } = {},
): Promise<OrderResult<InternalOrder>> {
  const pending = submissions.get(orderId);
  if (pending) return pending;
  const submission = submitOnce(orderId, options);
  submissions.set(orderId, submission);
  try {
    return await submission;
  } finally {
    submissions.delete(orderId);
  }
}

// A concurrent worker may already have committed, or our own COMMIT may have lost
// its acknowledgement. Never publish an unconfirmed URL or fail a linked session.
async function resumeStoredCheckout(orderId: string): Promise<OrderResult<InternalOrder>> {
  const stored = await (await durableOrders()).loadDurableOrder(orderId).catch(() => null);
  if (stored && (stored.status === "SUBMITTED" || stored.paymentStatus === "PAID")) {
    return { ok: true, data: saveOrder(stored) };
  }
  if (stored && (stored.status === "CANCELLED" || stored.status === "FAILED")) {
    saveOrder(stored);
    releaseOrderKey(stored.idempotencyKey, stored.id);
  }
  return orderFailure("provider_unavailable");
}

async function failCardAttempt(
  order: InternalOrder,
  attempt: string,
  code: OrderErrorCode,
): Promise<OrderResult<InternalOrder>> {
  const failed: InternalOrder = { ...order, status: "FAILED", failureCode: code, paymentUrl: null };
  const db = await durableOrders();
  const changed = await db.recordUnpaidOutcome(failed, attempt).catch(() => false);
  if (!changed) return resumeStoredCheckout(order.id);
  saveOrder(failed);
  releaseOrderKey(order.idempotencyKey, order.id);
  logIntegrationEvent({
    provider: order.provider,
    eventType: "order.submit_failed",
    status: "error",
    payloadReference: order.id,
    detail: code,
  });
  return orderFailure(code);
}

async function submitOnce(
  orderId: string,
  options: { returnTo?: "web" | "app" },
): Promise<OrderResult<InternalOrder>> {
  let order = readOrder(orderId);
  if (!order) return orderFailure("order_not_found");
  // Never answer a retry with an earlier failed attempt as if it had been placed.
  if (order.status === "FAILED" || order.status === "CANCELLED") {
    return orderFailure("provider_unavailable");
  }
  if (order.status === "SUBMITTED" && isDurable(order)) {
    // A provider callback on another process may already have settled this order.
    return resumeStoredCheckout(order.id);
  }
  if (order.status !== "CREATED") return { ok: true, data: order };

  const providerLocationId = order.providerLocationId;
  if (!providerLocationId) return fail(order, "location_not_mapped");

  const adapter = await adapterFor(order);
  if (!adapter || !adapter.isConfigured(order.locationId)) {
    return fail(order, "provider_unavailable");
  }

  // The order is stored before Clover is asked for a payment page: no money without a durable order.
  const durable = isDurable(order);
  if (durable) {
    let stored: InternalOrder;
    try {
      stored = await (await durableOrders()).persistNewOrder(order);
    } catch {
      return fail(order, "provider_unavailable");
    }
    // Even the same id may have advanced on another worker.
    if (stored.status === "FAILED" || stored.status === "CANCELLED") {
      return orderFailure("provider_unavailable");
    }
    order = saveOrder(stored);
    if (order.status !== "CREATED") return { ok: true, data: order };
  }

  if (order.paymentMethod === "INTERAC") return submitInteracOrder(order, durable);

  const attempt = durable ? randomUUID() : null;
  if (attempt) {
    const db = await durableOrders();
    const claimed = await db.claimCardCheckout(order.id, attempt).catch(() => false);
    if (!claimed) return resumeStoredCheckout(order.id);
  }

  const result = await adapter
    .createOrder(orderToUniversalDraft(order), providerLocationId, order.idempotencyKey, {
      orderId: order.id,
      ...(options.returnTo ? { returnTo: options.returnTo } : {}),
    })
    .catch(() => null);
  if (!result?.ok) {
    const code = result?.error.code ?? "provider_unavailable";
    return attempt ? failCardAttempt(order, attempt, code) : fail(order, code);
  }

  const session = {
    status: result.data.status,
    providerOrderId: result.data.providerOrderId,
    providerStatus: result.data.providerStatus,
    orderNumber: result.data.orderNumber,
    subtotal: result.data.subtotal ?? order.subtotal,
    tax: result.data.tax,
    total: result.data.total,
    paymentUrl: result.data.paymentUrl ?? null,
  };

  if (attempt) {
    try {
      const db = await durableOrders();
      const stored = await db.linkCheckoutSession({ ...order, ...session }, attempt);
      return { ok: true, data: saveOrder(stored) };
    } catch {
      return failCardAttempt(order, attempt, "provider_unavailable");
    }
  }
  const updated = updateOrder(order.id, session);
  return updated ? { ok: true, data: updated } : orderFailure("order_not_found");
}

/**
 * Interac e-Transfer: no payment page. The order is priced from Clover now (the amount to request), stored, and the
 * restaurant is alerted; it reaches Clover and the kitchen when staff mark it paid (payments/interac.server.ts).
 */
async function submitInteracOrder(
  order: InternalOrder,
  durable: boolean,
): Promise<OrderResult<InternalOrder>> {
  const { priceForInterac, websiteOrderNumber } =
    await import("@/lib/integration/providers/clover/orders");
  const priced = await priceForInterac(orderToUniversalDraft(order), order.id);
  if (!priced.ok) return fail(order, priced.error.code);
  const updated: InternalOrder = {
    ...order,
    status: "SUBMITTED",
    updatedAt: new Date().toISOString(),
    providerStatus: "awaiting_interac",
    orderNumber: websiteOrderNumber(order.id),
    subtotal: priced.data.subtotal,
    tax: priced.data.tax,
    total: priced.data.total,
    interac: {
      status: "awaiting_request",
      amount: priced.data.total,
      lines: priced.data.lines,
      updatedAt: new Date().toISOString(),
    },
  };
  if (durable) {
    const db = await durableOrders();
    const first = await db.recordInteracPending(updated).catch(() => false);
    if (!first) return resumeStoredCheckout(order.id);
  }
  saveOrder(updated);
  const { announceInteracOrder } = await import("@/lib/payments/interac.server");
  await announceInteracOrder(updated).catch(() => undefined);
  return { ok: true, data: updated };
}

/**
 * Clover's Hosted Checkout webhook said the payment for this checkout session went through (or was declined).
 * Null when the linked Clover checkout is unknown (another instance, restart,
 * or an unrelated provider). The webhook must fail closed without touching Clover.

 */
export function applyCloverPayment(
  checkoutSessionId: string,
  paymentId: string | null,
  approved: boolean,
): InternalOrder | null {
  const order = findOrderByProviderId("clover", checkoutSessionId);
  if (!order) return null;
  // A cancelled/failed checkout cannot be resurrected by a late callback,
  // and one checkout cannot silently switch to a different Clover payment.
  // Both conditions require explicit merchant review, not automatic printing.

  if (order.status === "CANCELLED" || order.status === "FAILED") return null;
  if (
    approved &&
    (!paymentId || (order.providerPaymentId && order.providerPaymentId !== paymentId))
  )
    return null;
  if (!approved) return updateOrder(order.id, { providerStatus: "payment_declined" });
  updateOrder(order.id, {
    paymentStatus: "PAID",
    paymentUrl: null,
    ...(paymentId ? { providerPaymentId: paymentId } : {}),
  });
  return applyStatus(order.id, "ACCEPTED", "paid");
}

/** 4 — CANCEL. */
export async function cancelOrder(
  orderId: string,
  reason: string,
): Promise<OrderResult<InternalOrder>> {
  const order = await getOrderById(orderId);
  if (!order) return orderFailure("order_not_found");
  if (order.status === "CANCELLED" || order.status === "FAILED") return { ok: true, data: order };
  if (order.status === "READY" || order.status === "COMPLETED") {
    return orderFailure("not_cancellable");
  }

  if (order.providerOrderId) {
    const adapter = await adapterFor(order);
    const result = await adapter?.cancelOrder(order.providerOrderId, reason);
    if (result && !result.ok) return orderFailure(result.error.code);
  }

  if (isDurable(order)) {
    // Cancel in PostgreSQL before changing this process's cache. The read above may
    // be stale: another worker can link a Clover session while this request waits.
    const updatedAt = new Date().toISOString();
    const cancelled: InternalOrder = {
      ...order,
      status: "CANCELLED",
      paymentUrl: null,
      updatedAt,
      ...(order.paymentMethod === "INTERAC" && order.interac
        ? {
            providerStatus: "interac_cancelled",
            interac: { ...order.interac, status: "cancelled" as const, updatedAt },
          }
        : {}),
    };
    const db = await durableOrders();
    let changed: boolean;
    try {
      changed = await db.recordUnpaidOutcome(cancelled);
    } catch {
      return orderFailure("provider_unavailable");
    }
    if (!changed) {
      const latest = await db.loadDurableOrder(order.id).catch(() => null);
      if (latest) saveOrder(latest);
      return orderFailure("not_cancellable");
    }
    saveOrder(cancelled);
    releaseOrderKey(order.idempotencyKey, order.id);
    return { ok: true, data: cancelled };
  }

  const updated = applyStatus(order.id, "CANCELLED");
  if (updated) releaseOrderKey(updated.idempotencyKey, updated.id);
  return updated ? { ok: true, data: updated } : orderFailure("order_not_found");
}

/** 5 — STATUS. Reads the provider when one exists, otherwise our own record. */
export async function getOrderStatus(orderId: string): Promise<OrderResult<OrderStatus>> {
  const order = await getOrderById(orderId);
  if (!order) return orderFailure("order_not_found");
  if (!order.providerOrderId) return { ok: true, data: order.status };

  const adapter = await adapterFor(order);
  const result = await adapter?.getStatus(order.providerOrderId);
  if (result?.ok) {
    applyStatus(order.id, result.data.status, result.data.providerStatus);
    return { ok: true, data: result.data.status };
  }
  return { ok: true, data: order.status };
}

/** Applied by the verified webhook receiver. */
export function applyProviderStatusUpdate(
  provider: IntegrationProviderId,
  providerOrderId: string,
  status: OrderStatus,
  providerStatus: string,
): InternalOrder | null {
  const order = findOrderByProviderId(provider, providerOrderId);
  if (!order) return null;
  return applyStatus(order.id, status, providerStatus);
}

/** The stored copy when there is one (it survives restarts), refreshed into this process; else memory. */
export async function getOrderById(orderId: string): Promise<InternalOrder | null> {
  if (durableOrderStoreConfigured()) {
    try {
      const stored = await (await durableOrders()).loadDurableOrder(orderId);
      if (stored) return saveOrder(stored);
    } catch {
      // A read failure cannot confirm an outstanding balance.
    }
    const cached = readOrder(orderId);
    return cached ? cachedSummary(cached) : null;
  }
  return readOrder(orderId);
}

/** A signed-in TAKATAK customer's orders: the stored ones (any device), else this process's copies. */
export async function listOrdersOfTakatakCustomer(takatakSub: string): Promise<InternalOrder[]> {
  if (durableOrderStoreConfigured()) {
    try {
      return await (await durableOrders()).listDurableOrdersForCustomer(takatakSub);
    } catch {
      // Database briefly unreachable: fall back to this process's copies.
    }
  }
  return listAllOrders(500)
    .filter((o) => o.customer.takatakCustomerId === takatakSub)
    .map((order) => (isDurable(order) ? cachedSummary(order) : order));
}

export function listCustomerOrders(customerId: string | null, phone: string | null) {
  return listOrdersForCustomer(customerId, phone);
}

export async function listRecentOrders(limit = 50): Promise<InternalOrder[]> {
  const local = listAllOrders(limit);
  if (!durableOrderStoreConfigured()) return local;
  let stored: InternalOrder[];
  try {
    stored = await (await durableOrders()).listDurableOrders(limit);
  } catch {
    return local;
  }
  const ids = new Set(stored.map((o) => o.id));
  return [...stored, ...local.filter((o) => !ids.has(o.id))]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}
