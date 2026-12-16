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
