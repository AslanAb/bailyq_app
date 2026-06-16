import {
  DailyQuote,
  DailyQuoteErrorBody,
  FetchDailyQuoteInput,
} from '@/src/features/daily-quote/daily-quote.types';
import { resolveSupabaseAnonKey, resolveSupabaseUrl } from '@/src/lib/supabase-env';
import { supabase } from '@/src/lib/supabase';

export function getDeviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export function getLocalDateIso(timezone?: string) {
  const timeZone = timezone?.trim() || 'Europe/Moscow';

  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Moscow',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }
}

function getDailyQuoteEndpoint() {
  return `${resolveSupabaseUrl()}/functions/v1/ai-daily-quote`;
}

async function getAccessToken() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  if (!session?.access_token) {
    throw new Error('Требуется авторизация.');
  }

  return session.access_token;
}

async function readCachedDailyQuote(localDate: string) {
  const { data, error } = await supabase
    .from('ai_daily_quotes')
    .select('quote_text, local_date, created_at, updated_at')
    .eq('local_date', localDate)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return {
    quote_text: data.quote_text,
    local_date: data.local_date,
    cached: true,
    created_at: data.created_at,
    updated_at: data.updated_at,
  } satisfies DailyQuote;
}

async function invokeDailyQuoteEdge(refresh: boolean, timezone?: string) {
  const accessToken = await getAccessToken();
  const response = await fetch(getDailyQuoteEndpoint(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: resolveSupabaseAnonKey(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      timezone,
      refresh,
    }),
  });

  let body: DailyQuote & DailyQuoteErrorBody;

  try {
    body = (await response.json()) as DailyQuote & DailyQuoteErrorBody;
  } catch {
    if (response.status === 404) {
      throw new Error('Сервис мысли дня временно недоступен.');
    }

    throw new Error('Не удалось получить цитату дня.');
  }

  if (!response.ok) {
    if (body.quote_text && body.local_date) {
      return {
        quote_text: body.quote_text,
        local_date: body.local_date,
        cached: body.cached ?? true,
      } satisfies DailyQuote;
    }

    throw new Error(body.message ?? 'Не удалось получить цитату дня.');
  }

  return {
    quote_text: body.quote_text,
    local_date: body.local_date,
    cached: body.cached ?? false,
    created_at: body.created_at,
    updated_at: body.updated_at,
    generations_left: body.generations_left,
  } satisfies DailyQuote;
}

export async function fetchDailyQuote(input: FetchDailyQuoteInput = {}): Promise<DailyQuote> {
  const timezone = getDeviceTimezone();
  const localDate = getLocalDateIso(timezone);

  if (!input.refresh) {
    const cached = await readCachedDailyQuote(localDate);

    if (cached) {
      return cached;
    }
  }

  return invokeDailyQuoteEdge(Boolean(input.refresh), timezone);
}

export function getMsUntilLocalMidnight(timezone?: string) {
  const now = new Date();
  const tz = timezone?.trim() || 'Europe/Moscow';

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const year = Number(lookup.year);
    const month = Number(lookup.month);
    const day = Number(lookup.day);
    const hour = Number(lookup.hour);
    const minute = Number(lookup.minute);
    const second = Number(lookup.second);
    const elapsedMs = (((hour * 60 + minute) * 60) + second) * 1000;
    const dayMs = 24 * 60 * 60 * 1000;

    return Math.max(dayMs - elapsedMs, 60_000);
  } catch {
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);

    return Math.max(midnight.getTime() - now.getTime(), 60_000);
  }
}
