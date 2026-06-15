import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';

import { getAiConfig } from '../_shared/ai/config.ts';
import { callDeepSeekChat, streamDeepSeekChat } from '../_shared/ai/deepseek.ts';
import { jsonResponse, sseEvent, streamHeaders } from '../_shared/ai/http.ts';
import { SYSTEM_PROMPT } from '../_shared/ai/prompts.ts';
import {
  getCachedFinancialSnapshot,
  setCachedFinancialSnapshot,
} from '../_shared/ai/snapshot-cache.ts';
import { maybeUpdateConversationSummary } from '../_shared/ai/summary.ts';
import type { AiChatRequest, StoredMessage } from '../_shared/ai/types.ts';

function createConversationTitle(message: string) {
  const normalized = message.replace(/\s+/g, ' ').trim();
  return normalized.slice(0, 60) || 'Новый чат';
}

function getUtcDayStartIso() {
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  return dayStart.toISOString();
}

function buildChatMessages(params: {
  snapshot: unknown;
  summary: string | null;
  recentMessages: StoredMessage[];
}) {
  const messages = [
    { role: 'system' as const, content: SYSTEM_PROMPT },
    {
      role: 'system' as const,
      content: `Financial snapshot JSON:\n${JSON.stringify(params.snapshot)}`,
    },
    {
      role: 'system' as const,
      content: params.summary
        ? `Conversation summary:\n${params.summary}`
        : 'No conversation summary yet.',
    },
  ];

  for (const message of params.recentMessages) {
    if (message.role === 'user' || message.role === 'assistant') {
      messages.push({
        role: message.role,
        content: message.content,
      });
    }
  }

  return messages;
}

async function loadFinancialSnapshot(
  supabase: SupabaseClient,
  userId: string,
  timezone: string | null
) {
  const cachedSnapshot = getCachedFinancialSnapshot(userId, timezone);

  if (cachedSnapshot) {
    return cachedSnapshot;
  }

  const { data: snapshot, error: snapshotError } = await supabase.rpc('get_ai_financial_snapshot', {
    p_timezone: timezone,
  });

  if (snapshotError) {
    throw new Error('snapshot_failed');
  }

  setCachedFinancialSnapshot(userId, timezone, snapshot ?? {});
  return snapshot ?? {};
}

async function finalizeAssistantMessage(params: {
  supabase: SupabaseClient;
  userId: string;
  conversationId: string;
  config: ReturnType<typeof getAiConfig>;
  assistantContent: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}) {
  const { supabase, userId, conversationId, config, assistantContent, usage } = params;

  const { data: assistantMessage, error: insertAssistantMessageError } = await supabase
    .from('ai_messages')
    .insert({
      user_id: userId,
      conversation_id: conversationId,
      role: 'assistant',
      content: assistantContent,
      metadata: {
        provider: config.provider,
        model: config.model,
        usage: usage ?? null,
      },
    })
    .select('role, content, created_at')
    .single();

  if (insertAssistantMessageError || !assistantMessage) {
    throw new Error('assistant_message_save_failed');
  }

  await Promise.all([
    supabase
      .from('ai_conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', conversationId)
      .eq('user_id', userId),
    supabase.from('ai_usage_events').insert({
      user_id: userId,
      conversation_id: conversationId,
      feature: 'ai_chat',
      provider: config.provider,
      model: config.model,
      input_tokens: usage?.prompt_tokens ?? 0,
      output_tokens: usage?.completion_tokens ?? 0,
      estimated_cost_usd: 0,
      metadata: {},
    }),
  ]);

  try {
    await maybeUpdateConversationSummary({
      supabase,
      userId,
      conversationId,
      config,
    });
  } catch (summaryError) {
    console.error('Summary update failed:', summaryError);
  }

  return assistantMessage;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: streamHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }

  const config = getAiConfig();

  if (!config.apiKey) {
    return jsonResponse(
      {
        error: 'missing_secret',
        message: 'DEEPSEEK_API_KEY is not configured in Supabase Edge Function secrets.',
      },
      500
    );
  }

  const authHeader = req.headers.get('Authorization');

  if (!authHeader) {
    return jsonResponse(
      {
        error: 'unauthorized',
        message: 'Требуется авторизация.',
      },
      401
    );
  }

  let body: AiChatRequest;

  try {
    body = await req.json();
  } catch {
    return jsonResponse(
      {
        error: 'invalid_request',
        message: 'Некорректное тело запроса.',
      },
      400
    );
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const useStream = body.stream !== false;

  if (!message) {
    return jsonResponse(
      {
        error: 'empty_message',
        message: 'Сообщение не может быть пустым.',
      },
      400
    );
  }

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
    return jsonResponse(
      {
        error: 'unauthorized',
        message: 'Требуется авторизация.',
      },
      401
    );
  }

  const { count: dailyUsageCount, error: dailyUsageError } = await supabase
    .from('ai_usage_events')
    .select('*', { count: 'exact', head: true })
    .eq('feature', 'ai_chat')
    .gte('created_at', getUtcDayStartIso());

  if (dailyUsageError) {
    return jsonResponse(
      {
        error: 'usage_check_failed',
        message: 'Не удалось проверить дневной лимит AI.',
      },
      500
    );
  }

  if ((dailyUsageCount ?? 0) >= config.dailyLimit) {
    return jsonResponse(
      {
        error: 'daily_ai_limit_reached',
        message: 'Дневной лимит AI-сообщений исчерпан.',
      },
      429
    );
  }

  let conversationId = typeof body.conversation_id === 'string' ? body.conversation_id.trim() : '';

  if (conversationId) {
    const { data: conversation, error: conversationError } = await supabase
      .from('ai_conversations')
      .select('id, user_id')
      .eq('id', conversationId)
      .maybeSingle();

    if (conversationError) {
      return jsonResponse(
        {
          error: 'conversation_lookup_failed',
          message: 'Не удалось найти чат.',
        },
        500
      );
    }

    if (!conversation || conversation.user_id !== user.id) {
      return jsonResponse(
        {
          error: 'forbidden_conversation',
          message: 'Этот чат недоступен.',
        },
        403
      );
    }
  } else {
    const { data: createdConversation, error: createConversationError } = await supabase
      .from('ai_conversations')
      .insert({
        user_id: user.id,
        title: createConversationTitle(message),
      })
      .select('id')
      .single();

    if (createConversationError || !createdConversation) {
      return jsonResponse(
        {
          error: 'conversation_create_failed',
          message: 'Не удалось создать новый чат.',
        },
        500
      );
    }

    conversationId = createdConversation.id;
  }

  const { error: insertUserMessageError } = await supabase.from('ai_messages').insert({
    user_id: user.id,
    conversation_id: conversationId,
    role: 'user',
    content: message,
    metadata: {},
  });

  if (insertUserMessageError) {
    return jsonResponse(
      {
        error: 'message_save_failed',
        message: 'Не удалось сохранить сообщение.',
      },
      500
    );
  }

  const timezone =
    typeof body.timezone === 'string' && body.timezone.trim() ? body.timezone.trim() : null;

  let snapshot: unknown;

  try {
    snapshot = await loadFinancialSnapshot(supabase, user.id, timezone);
  } catch {
    return jsonResponse(
      {
        error: 'snapshot_failed',
        message: 'Не удалось получить финансовый snapshot.',
      },
      500
    );
  }

  const [{ data: summaryRow }, { data: recentMessages, error: recentMessagesError }] =
    await Promise.all([
      supabase
        .from('ai_conversation_summaries')
        .select('summary')
        .eq('conversation_id', conversationId)
        .maybeSingle(),
      supabase
        .from('ai_messages')
        .select('id, role, content, created_at')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: false })
        .limit(config.maxInputMessages),
    ]);

  if (recentMessagesError) {
    return jsonResponse(
      {
        error: 'history_load_failed',
        message: 'Не удалось загрузить историю чата.',
      },
      500
    );
  }

  const orderedRecentMessages = [...(recentMessages ?? [])].reverse() as StoredMessage[];
  const chatMessages = buildChatMessages({
    snapshot,
    summary: summaryRow?.summary ?? null,
    recentMessages: orderedRecentMessages,
  });

  if (!useStream) {
    try {
      const aiResult = await callDeepSeekChat({
        apiKey: config.apiKey,
        model: config.model,
        messages: chatMessages,
        temperature: 0.3,
        maxTokens: config.maxOutputTokens,
      });

      const assistantContent = aiResult.choices?.[0]?.message?.content?.trim();

      if (!assistantContent) {
        return jsonResponse(
          {
            error: 'empty_ai_response',
            message: 'AI вернул пустой ответ.',
          },
          502
        );
      }

      const assistantMessage = await finalizeAssistantMessage({
        supabase,
        userId: user.id,
        conversationId,
        config,
        assistantContent,
        usage: aiResult.usage,
      });

      return jsonResponse({
        conversation_id: conversationId,
        message: {
          role: assistantMessage.role,
          content: assistantMessage.content,
          created_at: assistantMessage.created_at,
        },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown DeepSeek error';

      return jsonResponse(
        {
          error: 'deepseek_request_failed',
          message: errorMessage,
        },
        502
      );
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const enqueue = (payload: unknown) => {
        controller.enqueue(encoder.encode(sseEvent(payload)));
      };

      enqueue({
        type: 'meta',
        conversation_id: conversationId,
      });

      let assistantContent = '';

      try {
        const { usage } = await streamDeepSeekChat({
          apiKey: config.apiKey,
          model: config.model,
          messages: chatMessages,
          temperature: 0.3,
          maxTokens: config.maxOutputTokens,
          onDelta: (delta) => {
            assistantContent += delta;
            enqueue({
              type: 'delta',
              content: delta,
            });
          },
        });

        const normalizedContent = assistantContent.trim();

        if (!normalizedContent) {
          enqueue({
            type: 'error',
            error: 'empty_ai_response',
            message: 'AI вернул пустой ответ.',
          });
          controller.close();
          return;
        }

        const assistantMessage = await finalizeAssistantMessage({
          supabase,
          userId: user.id,
          conversationId,
          config,
          assistantContent: normalizedContent,
          usage,
        });

        enqueue({
          type: 'done',
          conversation_id: conversationId,
          message: {
            role: assistantMessage.role,
            content: assistantMessage.content,
            created_at: assistantMessage.created_at,
          },
        });
        controller.close();
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown DeepSeek error';

        enqueue({
          type: 'error',
          error: 'deepseek_request_failed',
          message: errorMessage,
        });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: streamHeaders,
  });
});
