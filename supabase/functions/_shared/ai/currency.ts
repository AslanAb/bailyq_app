/** Replace ruble wording with tenge in AI-generated Russian text. */
export function normalizeQuoteCurrencyToTenge(text: string) {
  return text
    .replace(/(\d[\d\s]*)\s*руб(?:л(?:ей|я|ь|ей)?)?\.?/giu, '$1 ₸')
    .replace(/(\d[\d\s]*)\s*₽/gu, '$1 ₸')
    .replace(/(\d[\d\s]*)\s*(?:RUB|rub)\b/giu, '$1 ₸')
    .replace(/₽/gu, '₸')
    .replace(/\bруб(?:л(?:ей|я|ь|ей)?)?\.?\b/giu, '₸')
    .replace(/\b(?:RUB|rub)\b/g, '₸');
}
