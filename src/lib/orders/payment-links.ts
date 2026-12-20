import type { InternalOrder } from "./types";

/** A Clover payment link is an untrusted URL until its destination is verified.
 * Keep the customer receipt at least as strict as the durable checkout-session DB guard.
 * BMO request-money URLs use a separate `interac.payUrl` field.
 */
export function safeCloverCheckoutUrl(input: unknown): string | null {
  if (typeof input !== "string" || input.length === 0 || input.length > 2048) return null;
  try {
    const url = new URL(input);
    if (
      url.protocol !== "https:" ||
      !/(^|\.)clover\.com$/i.test(url.hostname) ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

/** Only a request confirmed sent by BMO may offer a payment link on the receipt.
 * ACSP means settlement is already in progress. Unknown states also stay closed.
 */
export function interacReceiptUrl(order: InternalOrder): string | null {
  const interac = order.interac;
  const bmo = interac?.bmo;
  if (
    order.status !== "SUBMITTED" ||
    order.paymentStatus !== "UNPAID" ||
    order.paymentMethod !== "INTERAC" ||
    interac?.status !== "requested" ||
    interac.error ||
    bmo?.status !== "ACTC" ||
    bmo.error ||
    !Number.isSafeInteger(interac.amount) ||
    interac.amount <= 0 ||
    interac.amount !== order.total
  ) {
    return null;
  }
  const raw = bmo.gatewayUrl;
  if (typeof raw !== "string" || raw.length > 2048 || !/^https:\/\//i.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      !/(^|\.)interac\.ca$/i.test(url.hostname) ||
      url.port ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

/** A failed submission or a cached fallback cannot establish a current balance. */
export function withoutPaymentLinks(order: InternalOrder): InternalOrder {
  const interac = order.interac;
  if (interac?.bmo?.gatewayUrl) {
    return {
      ...order,
      paymentUrl: null,
      interac: { ...interac, bmo: { ...interac.bmo, gatewayUrl: null } },
    };
  }
  return order.paymentUrl ? { ...order, paymentUrl: null } : order;
}
