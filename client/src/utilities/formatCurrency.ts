/**
 * Formats an integer amount in the smallest currency unit (cents).
 * The API always returns prices in cents.
 */
export function formatCurrency(
  amountInCents: number,
  currency: string,
): string {
  const amount = amountInCents / 100;

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}
