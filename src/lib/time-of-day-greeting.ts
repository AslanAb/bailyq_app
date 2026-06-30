import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getDeviceTimezone } from '@/src/lib/local-date';

export type TimeOfDayPeriod = 'morning' | 'day' | 'evening' | 'night';

function getLocalHour(date = new Date(), timezone?: string) {
  const timeZone = timezone?.trim() || getDeviceTimezone();

  if (timeZone) {
    const hourPart = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .find((part) => part.type === 'hour');

    if (hourPart?.value !== undefined) {
      return Number(hourPart.value);
    }
  }

  return date.getHours();
}

export function getTimeOfDayPeriod(date = new Date(), timezone?: string): TimeOfDayPeriod {
  const hour = getLocalHour(date, timezone);

  if (hour >= 6 && hour < 12) {
    return 'morning';
  }

  if (hour >= 12 && hour < 18) {
    return 'day';
  }

  if (hour >= 18 && hour < 22) {
    return 'evening';
  }

  return 'night';
}

/** Local time-of-day greeting for the home header. */
export function getTimeOfDayGreeting(date = new Date(), timezone?: string) {
  switch (getTimeOfDayPeriod(date, timezone)) {
    case 'morning':
      return 'Доброе утро';
    case 'day':
      return 'Добрый день';
    case 'evening':
      return 'Добрый вечер';
    default:
      return 'Прекрасная ночь';
  }
}

export function useTimeOfDayGreeting() {
  const [greeting, setGreeting] = useState(() => getTimeOfDayGreeting());

  useFocusEffect(
    useCallback(() => {
      setGreeting(getTimeOfDayGreeting());
    }, [])
  );

  return greeting;
}

export function useTimeOfDayPeriod() {
  const [period, setPeriod] = useState(() => getTimeOfDayPeriod());

  useFocusEffect(
    useCallback(() => {
      setPeriod(getTimeOfDayPeriod());
    }, [])
  );

  return period;
}
