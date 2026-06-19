import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

import { createClient } from 'jsr:@supabase/supabase-js@2';

import { getAiConfig } from '../_shared/ai/config.ts';
import { callDeepSeekChat } from '../_shared/ai/deepseek.ts';
import {
  buildDailyQuoteContext,
  DAILY_QUOTE_SYSTEM_PROMPT,
} from '../_shared/ai/daily-quote-prompt.ts';
import { buildDailyQuoteUserReminder } from '../_shared/ai/zhaneko-persona.ts';
import { normalizeQuoteCurrencyToTenge } from '../_shared/ai/currency.ts';
import { jsonResponse } from '../_shared/ai/http.ts';
import {
  getCachedFinancialSnapshot,
  setCachedFinancialSnapshot,
} from '../_shared/ai/snapshot-cache.ts';

type DailyQuoteRequest = {
  timezone?: string;
  refresh?: boolean;
};

function getLocalDateIso(timezone: string | null) {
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

function getDailyQuoteLimit() {
  return Number(Deno.env.get('AI_DAILY_QUOTE_LIMIT') ?? '8');
}

function getDailyQuoteMaxTokens() {
  return Number(Deno.env.get('AI_DAILY_QUOTE_MAX_TOKENS') ?? '120');
}

function normalizeQuoteText(raw: string) {
  return normalizeQuoteCurrencyToTenge(
    raw
      .replace(/^["'«]+|["'»]+$/g, '')
      .trim()
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .slice(0, 280)
  );
}

async function loadFinancialSnapshot(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  timezone: string | null
) {
  const cachedSnapshot = getCachedFinancialSnapshot(userId, timezone);

  if (cachedSnapshot) {
    return cachedSnapshot as Record<string, unknown>;
  }

  const { data: snapshot, error: snapshotError } = await supabase.rpc('get_ai_financial_snapshot', {
    p_timezone: timezone,
  });

  if (snapshotError) {
    throw new Error('snapshot_failed');
  }

  const normalized = (snapshot ?? {}) as Record<string, unknown>;
  setCachedFinancialSnapshot(userId, timezone, normalized);
  return normalized;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed', message: 'Используйте POST.' }, 405);
  }

  const config = getAiConfig();

  if (!config.apiKey) {
    return jsonResponse(
      { error: 'ai_not_configured', message: 'AI не настроен на сервере.' },
      503
    );
  }

  const authHeader = req.headers.get('Authorization');

  if (!authHeader) {
    return jsonResponse({ error: 'unauthorized', message: 'Требуется авторизация.' }, 401);
  }

  let body: DailyQuoteRequest;

  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'invalid_request', message: 'Некорректное тело запроса.' }, 400);
  }

  const timezone = typeof body.timezone === 'string' ? body.timezone.trim() : null;
  const refresh = body.refresh === true;
  const localDate = getLocalDateIso(timezone);

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    {
      global: {
        headers: {
          Authorization: authHeader,
        },
      },
    }
  );

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return jsonResponse({ error: 'unauthorized', message: 'Требуется авторизация.' }, 401);
  }

  const { data: existingQuote, error: existingQuoteError } = await supabase
    .from('ai_daily_quotes')
    .select('id, quote_text, local_date, created_at, updated_at')
    .eq('user_id', user.id)
    .eq('local_date', localDate)
    .maybeSingle();

  if (existingQuoteError) {
    return jsonResponse(
      { error: 'quote_lookup_failed', message: 'Не удалось загрузить цитату дня.' },
      500
    );
  }

  if (existingQuote && !refresh) {
    return jsonResponse({
      quote_text: normalizeQuoteText(existingQuote.quote_text),
      local_date: existingQuote.local_date,
      cached: true,
      created_at: existingQuote.created_at,
      updated_at: existingQuote.updated_at,
    });
  }

  const { count: generationCount, error: generationCountError } = await supabase
    .from('ai_usage_events')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .eq('feature', 'ai_daily_quote')
    .filter('metadata->>local_date', 'eq', localDate);

  if (generationCountError) {
    return jsonResponse(
      { error: 'usage_check_failed', message: 'Не удалось проверить лимит цитат.' },
      500
    );
  }

  const dailyLimit = getDailyQuoteLimit();

  if ((generationCount ?? 0) >= dailyLimit) {
    if (existingQuote) {
      return jsonResponse(
        {
          error: 'daily_quote_limit_reached',
          message: 'Лимит обновлений цитаты на сегодня исчерпан.',
          quote_text: normalizeQuoteText(existingQuote.quote_text),
          local_date: existingQuote.local_date,
          cached: true,
        },
        429
      );
    }

    return jsonResponse(
      {
        error: 'daily_quote_limit_reached',
        message: 'Лимит обновлений цитаты на сегодня исчерпан.',
      },
      429
    );
  }

  let snapshot: Record<string, unknown>;

  try {
    snapshot = await loadFinancialSnapshot(supabase, user.id, timezone);
  } catch {
    return jsonResponse(
      { error: 'snapshot_failed', message: 'Не удалось получить финансовый snapshot.' },
      500
    );
  }

  const quoteContext = buildDailyQuoteContext(snapshot);

  const completion = await callDeepSeekChat({
    apiKey: config.apiKey,
    model: config.model,
    temperature: 0.9,
    maxTokens: getDailyQuoteMaxTokens(),
    messages: [
      { role: 'system', content: DAILY_QUOTE_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `Financial context JSON:\n${JSON.stringify(quoteContext)}\n\n${buildDailyQuoteUserReminder(refresh)}`,
      },
    ],
  });

  const rawQuote = completion.choices?.[0]?.message?.content ?? '';
  const quoteText = normalizeQuoteText(rawQuote);

  if (!quoteText) {
    return jsonResponse(
      { error: 'empty_quote', message: 'AI вернул пустую цитату.' },
      500
    );
  }

  const nowIso = new Date().toISOString();
  const metadata = {
    provider: config.provider,
    model: config.model,
    local_date: localDate,
    refresh,
  };

  const savePayload = {
    user_id: user.id,
    local_date: localDate,
    quote_text: quoteText,
    metadata,
    updated_at: nowIso,
  };

  const { data: savedQuote, error: saveQuoteError } = existingQuote
    ? await supabase
        .from('ai_daily_quotes')
        .update(savePayload)
        .eq('id', existingQuote.id)
        .select('quote_text, local_date, created_at, updated_at')
        .single()
    : await supabase
        .from('ai_daily_quotes')
        .insert({ ...savePayload, created_at: nowIso })
        .select('quote_text, local_date, created_at, updated_at')
        .single();

  if (saveQuoteError || !savedQuote) {
    return jsonResponse(
      { error: 'quote_save_failed', message: 'Не удалось сохранить цитату дня.' },
      500
    );
  }

  await supabase.from('ai_usage_events').insert({
    user_id: user.id,
    feature: 'ai_daily_quote',
    provider: config.provider,
    model: config.model,
    input_tokens: completion.usage?.prompt_tokens ?? 0,
    output_tokens: completion.usage?.completion_tokens ?? 0,
    estimated_cost_usd: 0,
    metadata,
  });

  return jsonResponse({
    quote_text: savedQuote.quote_text,
    local_date: savedQuote.local_date,
    cached: false,
    created_at: savedQuote.created_at,
    updated_at: savedQuote.updated_at,
    generations_left: Math.max(dailyLimit - (generationCount ?? 0) - 1, 0),
  });
});
