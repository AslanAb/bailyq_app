/** Calendar date (YYYY-MM-DD) in the device local timezone. */
export function toLocalDateIso(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/** Today's calendar date on the device. */
export function getTodayLocalDateIso() {
  return toLocalDateIso();
}

export function getDeviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export function getLocalDateIso(timezone?: string) {
  const timeZone = timezone?.trim() || getDeviceTimezone() || 'Europe/Moscow';

  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return toLocalDateIso();
  }
}

/** Parse YYYY-MM-DD as local calendar midnight (not UTC). */
export function parseLocalDateIso(value: string) {
  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) {
    return new Date(Number.NaN);
  }

  return new Date(year, month - 1, day);
}
