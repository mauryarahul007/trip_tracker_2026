/**
 * Split a formatted money string so decimals can be dimmed (Flutter MoneyText).
 * "₹ 1,200.00" → { whole: "₹ 1,200", fraction: ".00" }
 * Zero-decimal currencies (no ".") return fraction null.
 */
export function splitMoneyDisplay(formatted: string): { whole: string; fraction: string | null } {
  const firstDot = formatted.indexOf('.');
  const lastDot = formatted.lastIndexOf('.');
  // Money has a single decimal point; version-like "1.2.3" stays whole.
  if (firstDot < 0 || firstDot !== lastDot) {
    return { whole: formatted, fraction: null };
  }
  const frac = formatted.slice(lastDot + 1);
  if (!/^\d{1,2}$/.test(frac)) {
    return { whole: formatted, fraction: null };
  }
  return {
    whole: formatted.slice(0, lastDot),
    fraction: formatted.slice(lastDot),
  };
}
