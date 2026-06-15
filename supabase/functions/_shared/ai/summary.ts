import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';

import type { AiConfig } from './config.ts';
import { callDeepSeekChat } from './deepseek.ts';
import { buildSummaryUserContent } from './prompts.ts';
import type { ConversationSummaryRow, StoredMessage } from './types.ts';

function formatMessagesForSummary(messages: StoredMessage[]) {
  return messages.map((message) => `${message.role}: ${message.content}`).join('\n\n');
}

function getMessagesToSummarize(params: {
  allMessages: StoredMessage[];
  summaryRow: ConversationSummaryRow | null;
  keepLast: number;
  threshold: number;
}) {
  const { allMessages, summaryRow, keepLast, threshold } = params;

  if (allMessages.length <= keepLast) {
    return [];
  }

  const cutoffDate = summaryRow?.summarized_until_created_at ?? null;
  const afterSummary = cutoffDate
    ? allMessages.filter((message) => new Date(message.created_at) > new Date(cutoffDate))
    : allMessages;

  if (afterSummary.length <= threshold) {
    return [];
  }

  return afterSummary.slice(0, Math.max(afterSummary.length - keepLast, 0));
}

async function recordUsage(
  supabase: SupabaseClient,
  params: {
    userId: string;
    conversationId: string;
    feature: string;
    config: AiConfig;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
    };
  }
) {
  await supabase.from('ai_usage_events').insert({
    user_id: params.userId,
    conversation_id: params.conversationId,
    feature: params.feature,
    provider: params.config.provider,
    model: params.config.model,
    input_tokens: params.usage?.prompt_tokens ?? 0,
    output_tokens: params.usage?.completion_tokens ?? 0,
    estimated_cost_usd: 0,
    metadata: {},
  });
}

export async function maybeUpdateConversationSummary(params: {
  supabase: SupabaseClient;
  userId: string;
  conversationId: string;
  config: AiConfig;
}) {
  const { supabase, userId, conversationId, config } = params;

  if (!config.apiKey) {
    return;
  }

  const [{ data: summaryRow }, { data: allMessages, error: messagesError }] = await Promise.all([
    supabase
      .from('ai_conversation_summaries')
      .select('id, summary, summarized_until_message_id, summarized_until_created_at, messages_count')
      .eq('conversation_id', conversationId)
      .maybeSingle<ConversationSummaryRow>(),
    supabase
      .from('ai_messages')
      .select('id, role, content, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true }),
  ]);

  if (messagesError || !allMessages?.length) {
    return;
  }

  const messagesToSummarize = getMessagesToSummarize({
    allMessages: allMessages as StoredMessage[],
    summaryRow,
    keepLast: config.summaryKeepLast,
    threshold: config.summaryThreshold,
  });

  if (messagesToSummarize.length === 0) {
    return;
  }

  const lastSummarizedMessage = messagesToSummarize[messagesToSummarize.length - 1];
  const summaryResult = await callDeepSeekChat({
    apiKey: config.apiKey,
    model: config.model,
    messages: [
      {
        role: 'system',
        content: 'Ты помощник, который сжимает финансовые диалоги в краткое summary на русском языке.',
      },
      {
        role: 'user',
        content: buildSummaryUserContent({
          existingSummary: summaryRow?.summary ?? null,
          messagesText: formatMessagesForSummary(messagesToSummarize),
        }),
      },
    ],
    temperature: 0.2,
    maxTokens: config.maxOutputTokens,
  });

  const summaryText = summaryResult.choices?.[0]?.message?.content?.trim();

  if (!summaryText) {
    return;
  }

  const nextMessagesCount = (summaryRow?.messages_count ?? 0) + messagesToSummarize.length;
  const summaryPayload = {
    user_id: userId,
    conversation_id: conversationId,
    summary: summaryText.slice(0, 1500),
    summarized_until_message_id: lastSummarizedMessage.id,
    summarized_until_created_at: lastSummarizedMessage.created_at,
    messages_count: nextMessagesCount,
  };

  if (summaryRow?.id) {
    await supabase.from('ai_conversation_summaries').update(summaryPayload).eq('id', summaryRow.id);
  } else {
    await supabase.from('ai_conversation_summaries').insert(summaryPayload);
  }

  await recordUsage(supabase, {
    userId,
    conversationId,
    feature: 'ai_summary',
    config,
    usage: summaryResult.usage,
  });
}
