import { useQuery } from '@tanstack/react-query';

import {
  getAiConversations,
  getAiMessages,
  prefetchAiFinancialSnapshot,
} from '@/src/features/ai/ai.repository';

export const aiQueryKeys = {
  conversations: ['ai-conversations'] as const,
  messages: (conversationId: string) => ['ai-messages', conversationId] as const,
  snapshotPrefetch: ['ai-snapshot-prefetch'] as const,
};

export function usePrefetchAiFinancialSnapshot() {
  return useQuery({
    queryKey: aiQueryKeys.snapshotPrefetch,
    queryFn: () => prefetchAiFinancialSnapshot(),
    staleTime: 1000 * 45,
    gcTime: 1000 * 60,
    retry: 1,
  });
}

export function useAiConversationsQuery() {
  return useQuery({
    queryKey: aiQueryKeys.conversations,
    queryFn: getAiConversations,
    staleTime: 1000 * 30,
  });
}

export function useAiMessagesQuery(conversationId: string | null) {
  return useQuery({
    queryKey: aiQueryKeys.messages(conversationId ?? 'none'),
    queryFn: () => getAiMessages(conversationId!),
    enabled: Boolean(conversationId),
    staleTime: 1000 * 15,
  });
}
