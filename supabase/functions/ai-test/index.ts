import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

import { callDeepSeekChat } from '../_shared/ai/deepseek.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const apiKey = Deno.env.get('DEEPSEEK_API_KEY');
  const model = Deno.env.get('AI_MODEL') ?? 'deepseek-chat';

  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: 'missing_secret',
        message: 'DEEPSEEK_API_KEY is not configured in Supabase Edge Function secrets.',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  let userMessage = 'Скажи одним предложением на русском, что ты финансовый ассистент Zhaneko.';

  try {
    const body = await req.json();

    if (typeof body?.message === 'string' && body.message.trim()) {
      userMessage = body.message.trim();
    }
  } catch {
    // Use default smoke-test prompt when body is empty or invalid JSON.
  }

  try {
    const result = await callDeepSeekChat({
      apiKey,
      model,
      messages: [
        {
          role: 'system',
          content: 'Ты краткий финансовый ассистент приложения Zhaneko. Отвечай на русском.',
        },
        {
          role: 'user',
          content: userMessage,
        },
      ],
      temperature: 0.3,
      maxTokens: 200,
    });

    const reply = result.choices?.[0]?.message?.content?.trim() ?? '';

    return new Response(
      JSON.stringify({
        ok: true,
        model,
        reply,
        usage: result.usage ?? null,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown DeepSeek error';

    return new Response(
      JSON.stringify({
        error: 'deepseek_request_failed',
        message,
      }),
      {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
