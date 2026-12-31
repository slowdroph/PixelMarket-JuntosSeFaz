/**
 * Formata um valor inteiro na menor unidade da moeda (centavos).
 * A API sempre retorna os preços em centavos.
 */
export function formatCurrency(
  amountInCents: number,
  currency: string,
): string {
  const amount = amountInCents / 100;

  try {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}
