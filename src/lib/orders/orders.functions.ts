/**
 * Server functions for ordering.
 *
 * The checkout screen calls only these. Provider modules, credentials and the
 * order store are imported INSIDE handlers, so nothing server-only can ever
 * reach the browser bundle.
 */

import { createServerFn } from "@tanstack/react-start";
import {
  isGuestOrderCancelInput,
  isGuestOrderListInput,
  isGuestOrderReadInput,
} from "./guest-request-input";
import { safeCloverCheckoutUrl } from "./payment-links";
import type { OrderError } from "./errors";
import type { InternalOrder, OrderStatus, OrderType } from "./types";

/** Interac's payment page from BMO, only as an https link (never a script or another scheme). */
function safePayUrl(url: string | null | undefined): string | null {
  try {
    const u = new URL(url ?? "");
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export interface PlaceOrderInput {
  locationId: string;
  orderType: OrderType;
  lines: Array<{
    itemId: string;
    quantity: number;
    notes: string;
    selections: Record<string, string>;
  }>;
  customer: {
    customerId: string | null;
    takatakCustomerId: string | null;
    name: string | null;
    phone: string | null;
    email: string | null;
    isGuest: boolean;
  };
  deliveryAddress: string | null;
  notes: string;
  /** Cents; checked on the server (lib/pricing.ts). */
  tip?: number;
  paymentMethod?: "card" | "interac";
}

/** Customer-safe view of an order: no provider ids, no internal codes. */
export interface OrderView {
  id: string;
  orderNumber: string | null;
  locationId: string;
  status: OrderStatus;
  orderType: OrderType;
  createdAt: string;
  subtotal: number;
  /** Cents; null until Clover priced the order. */
  tax: number | null;
  tip: number;
  deliveryFee: number;
  total: number | null;
  customerName: string | null;
  deliveryAddress: string | null;
  notes: string | null;
  paymentStatus: InternalOrder["paymentStatus"];
  /** Clover's payment page while the order waits for payment; null otherwise. */
  paymentUrl: string | null;
  paymentMethod: "CARD" | "INTERAC";
  /** Interac e-Transfer: where the money request stands, and the amount (cents). */
  interac: { status: string; amount: number; payUrl: string | null; viaBmo: boolean } | null;
  items: Array<{
    productId: string;
    name: string;
    quantity: number;
    options: string[];
    selections: Record<string, string>;
    notes: string;
  }>;
}

export interface PlaceOrderResponse {
  ok: boolean;
  order: OrderView | null;
  error: OrderError | null;
}

export function toView(order: InternalOrder): OrderView {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    locationId: order.locationId,
    status: order.status,
    orderType: order.orderType,
    createdAt: order.createdAt,
    subtotal: order.subtotal,
    tax: order.tax,
    tip: order.tip ?? 0,
    deliveryFee: order.deliveryFee ?? 0,
    total: order.total,
    customerName: order.customer.name,
    deliveryAddress: order.deliveryAddress,
    notes: order.notes,
    paymentStatus: order.paymentStatus,
    paymentUrl: order.paymentStatus === "UNPAID" ? safeCloverCheckoutUrl(order.paymentUrl) : null,
    paymentMethod: order.paymentMethod ?? "CARD",
    interac: order.interac
      ? {
          status: order.interac.status,
          amount: order.interac.amount,
          payUrl: safePayUrl(order.interac.bmo?.gatewayUrl),
          viaBmo: Boolean(order.interac.bmo && order.interac.bmo.status !== "error"),
        }
      : null,
    items: order.items.map((i) => ({
      productId: i.productId,
      name: i.name,
      quantity: i.quantity,
      options: i.modifiers.map((m) => m.label),
      // Several options of one group are kept comma-separated, like the cart.
      selections: i.modifiers.reduce<Record<string, string>>((acc, m) => {
        const prev = acc[m.groupId];
        acc[m.groupId] = prev ? `${prev},${m.choiceId}` : m.choiceId;
        return acc;
      }, {}),
      notes: i.notes,
    })),
  };
}

/** Validate only — used to show problems before the customer commits. */
export const checkOrder = createServerFn({ method: "POST" })
  .inputValidator((input: PlaceOrderInput) => input)
  .handler(async ({ data }): Promise<{ valid: boolean; errors: OrderError[] }> => {
    const { validateOrder } = await import("./order-service");
    return validateOrder(data);
  });

/** Validate -> create internal order -> submit to the provider. */
export const placeOrder = createServerFn({ method: "POST" })
  .inputValidator((input: PlaceOrderInput) => input)
  .handler(async ({ data }): Promise<PlaceOrderResponse> => {
    const { checkoutBrowserNonce, grantOrderAccess, orderAccessConfigured } =
      await import("@/lib/security/order-access.server");
    const { orderError } = await import("./errors");
    // Without a stable signing key the customer could pay but never read a protected receipt.
    if (!orderAccessConfigured()) {
      return { ok: false, order: null, error: orderError("provider_unavailable") };
    }
    const { createOrder, submitOrder, validateOrder } = await import("./order-service");
    // Check the full untrusted JSON shape before passing customer properties
    // to the guest identity sanitizer (or attempting an order write).
    const validation = validateOrder(data);
    if (!validation.valid) {
      return { ok: false, order: null, error: validation.errors[0] ?? orderError("menu_changed") };
    }

    const { unverifiedCheckoutCustomer, verifiedCheckoutCustomer } =
      await import("@/lib/security/guest-identity");
    // The TAKATAK id comes only from the signed sign-in cookie; anything the browser claims is dropped.
    const { currentTakatakCustomer } = await import("@/lib/security/takatak-auth.server");
    const signedIn = currentTakatakCustomer();
    const request: PlaceOrderInput = {
      ...data,
      customer: signedIn
        ? verifiedCheckoutCustomer(data.customer, signedIn.sub)
        : unverifiedCheckoutCustomer(data.customer),
    };
    const created = createOrder(request, checkoutBrowserNonce());
    if (!created.ok) return { ok: false, order: null, error: created.error };

    // The cookie is issued before redirecting off-domain to Clover, even if the provider errors.
    grantOrderAccess(created.data.id);
    const submitted = await submitOrder(created.data.id);
    if (!submitted.ok) {
      return { ok: false, order: toView(created.data), error: submitted.error };
    }
    // The stored order for this same cart may be an earlier one (resubmitted across a restart).
    if (submitted.data.id !== created.data.id) grantOrderAccess(submitted.data.id);
    return { ok: true, order: toView(submitted.data), error: null };
  });

export const cancelMyOrder = createServerFn({ method: "POST" })
  .inputValidator((input: { orderId: string; reason: string }) => input)
  .handler(async ({ data }): Promise<PlaceOrderResponse> => {
    const { canReadOrder } = await import("@/lib/security/order-access.server");
    const { orderError } = await import("./errors");
    if (!isGuestOrderCancelInput(data) || !canReadOrder(data.orderId)) {
      return { ok: false, order: null, error: orderError("order_not_found") };
    }
    const { cancelOrder } = await import("./order-service");
    const result = await cancelOrder(data.orderId, data.reason);
    return result.ok
      ? { ok: true, order: toView(result.data), error: null }
      : { ok: false, order: null, error: result.error };
  });

/** Order history. Returns an empty list honestly until ordering is live. */
export const listMyOrders = createServerFn({ method: "POST" })
  .inputValidator((input: { customerId: string | null; phone: string | null }) => input)
  .handler(async ({ data }): Promise<{ orders: OrderView[] }> => {
    // Never allow malformed JSON or a non-string phone to throw on .replace().
    // A valid phone is just a filter, never an authorization to read a receipt.
    if (!isGuestOrderListInput(data)) return { orders: [] };
    // A phone is only an additional filter. It NEVER authorizes an order by itself.
    const { readableOrderIds } = await import("@/lib/security/order-access.server");
    const { getOrderById: findOrder, listOrdersOfTakatakCustomer } =
      await import("./order-service");
    const { currentTakatakCustomer } = await import("@/lib/security/takatak-auth.server");
    const phone = data.phone?.replace(/\D/g, "") ?? "";
    // This browser's receipts, plus every order of the signed-in TAKATAK customer (any device).
    const signedIn = currentTakatakCustomer();
    const byId = new Map<string, InternalOrder>();
    for (const o of await Promise.all(readableOrderIds().map(findOrder))) if (o) byId.set(o.id, o);
    if (signedIn)
      for (const o of await listOrdersOfTakatakCustomer(signedIn.sub)) byId.set(o.id, o);
    const orders = [...byId.values()].filter(
      (o) => !phone || (o.customer.phone ?? "").replace(/\D/g, "") === phone,
    );
    return { orders: orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(toView) };
  });

export const getOrderById = createServerFn({ method: "POST" })
  .inputValidator((input: { orderId: string }) => input)
  .handler(async ({ data }): Promise<{ order: OrderView | null }> => {
    if (!isGuestOrderReadInput(data)) return { order: null };
    const { canReadOrder } = await import("@/lib/security/order-access.server");
    const { currentTakatakCustomer } = await import("@/lib/security/takatak-auth.server");
    const signedIn = currentTakatakCustomer();
    if (!canReadOrder(data.orderId) && !signedIn) return { order: null };
    const { getOrderById: findOrder } = await import("./order-service");
    const order = await findOrder(data.orderId);
    // Without this browser's receipt, only the TAKATAK customer who placed it may read it.
    if (
      !order ||
      (!canReadOrder(data.orderId) && order.customer.takatakCustomerId !== signedIn?.sub)
    ) {
      return { order: null };
    }
    return { order: toView(order) };
  });

export interface AdminOrderRow {
  id: string;
  orderNumber: string | null;
  provider: string;
  locationId: string;
  providerLocationId: string | null;
  providerOrderId: string | null;
  status: OrderStatus;
  providerStatus: string | null;
  paymentStatus: string;
  failureCode: string | null;
  createdAt: string;
  itemCount: number;
}

export const getAdminOrders = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ generatedAt: string; orders: AdminOrderRow[] }> => {
    const { requireAdmin } = await import("@/lib/security/admin.server");
    requireAdmin();
    const { listRecentOrders } = await import("./order-service");
    return {
      generatedAt: new Date().toISOString(),
      orders: (await listRecentOrders(50)).map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        provider: o.provider,
        locationId: o.locationId,
        providerLocationId: o.providerLocationId,
        providerOrderId: o.providerOrderId,
        status: o.status,
        providerStatus: o.providerStatus,
        paymentStatus: o.paymentStatus,
        failureCode: o.failureCode,
        createdAt: o.createdAt,
        itemCount: o.items.length,
      })),
    };
  },
);
