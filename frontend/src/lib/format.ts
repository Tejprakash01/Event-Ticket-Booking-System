// Prices are shown in Indian rupees; the API stores plain decimal amounts.
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export function formatPrice(amount: number): string {
  return amount === 0 ? 'Free' : currency.format(amount);
}

/** "Sat, 12 Jul 2026, 7:30 pm" style, in the user's locale and timezone. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function dateParts(iso: string) {
  const date = new Date(iso);
  return {
    month: date.toLocaleString(undefined, { month: 'short' }),
    day: date.getDate(),
    weekday: date.toLocaleString(undefined, { weekday: 'short' }),
    time: date.toLocaleString(undefined, { hour: 'numeric', minute: '2-digit' }),
  };
}

export function seatsLeft(count: number): string {
  if (count <= 0) return 'No seats left';
  const label = `${count.toLocaleString()} ${count === 1 ? 'seat' : 'seats'} left`;
  return count <= 10 ? `Only ${label}` : label;
}

const CATEGORY_LABELS: Record<string, string> = {
  CONCERT: 'Concert',
  CONFERENCE: 'Conference',
  SPORTS: 'Sports',
  THEATRE: 'Theatre',
  OTHER: 'Other',
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}
