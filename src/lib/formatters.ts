export function formatCurrency(value: number, currencySymbol = '₸') {
  const formatted = new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: 0,
  }).format(value);

  return `${formatted} ${currencySymbol}`;
}
