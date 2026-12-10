/**
 * Prices travel through the API as decimal amounts (49.99) but are stored
 * and calculated as integer cents (4999), so totals are always exact.
 */
export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}
