/** Same North American prefix rule as checkout. Never match a suffix. */
export function phoneDigits(value: string): string {
  return value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
}

/** Only null requests the full list. The caller must already have authorized each order. */
export function matchesReceiptPhone(stored: string | null, filter: string | null): boolean {
  if (filter === null) return true;
  const digits = phoneDigits(filter);
  return digits.length >= 10 && digits.length <= 15 && digits === phoneDigits(stored ?? "");
}
