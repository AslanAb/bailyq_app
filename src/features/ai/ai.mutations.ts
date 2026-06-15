import { useMutation, useQueryClient } from '@tanstack/react-query';

import { deleteAiConversation, sendAiMessage } from '@/src/features/ai/ai.repository';
import { aiQueryKeys } from '@/src/features/ai/ai.queries';
import { SendAiMessageInput } from '@/src/features/ai/ai.types';

export function useSendAiMessageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SendAiMessageInput) => sendAiMessage(input),
    onSuccess: (data, variables) => {
      const conversationId = data.conversation_id;

      void queryClient.invalidateQueries({ queryKey: aiQueryKeys.conversations });
      void queryClient.invalidateQueries({
        queryKey: aiQueryKeys.messages(conversationId),
      });

      if (variables.conversationId && variables.conversationId !== conversationId) {
        void queryClient.invalidateQueries({
          queryKey: aiQueryKeys.messages(variables.conversationId),
        });
      }
    },
  });
}

export function useDeleteAiConversationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) => deleteAiConversation(conversationId),
    onSuccess: (_data, conversationId) => {
      queryClient.removeQueries({ queryKey: aiQueryKeys.messages(conversationId) });
      void queryClient.invalidateQueries({ queryKey: aiQueryKeys.conversations });
    },
  });
}
