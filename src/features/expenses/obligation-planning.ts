export function sanitizeAmountInput(value: string) {
  return value.replace(/[^\d.,\s]/g, '');
}

export function parseAmountInput(value: string) {
  const normalized = value.replace(/\s/g, '').replace(',', '.').trim();

  if (!normalized) {
    return null;
  }

  const parsed = Number(normalized);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

export function formatAmountInputValue(value: number | null | undefined) {
  if (value === null || value === undefined || value === 0) {
    return '';
  }

  return String(Math.round(value));
}

export function createEmptyPeriodAmountDrafts(periodIds: string[]) {
  return Object.fromEntries(periodIds.map((periodId) => [periodId, ''])) as Record<string, string>;
}
