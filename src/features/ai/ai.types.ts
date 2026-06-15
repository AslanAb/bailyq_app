export type AiConversation = {
  id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
};

export type AiMessageRole = 'user' | 'assistant' | 'system';

export type AiMessage = {
  id: string;
  role: AiMessageRole;
  content: string;
  metadata: Record<string, unknown>;
  created_at: string;
};

export type AiChatResponse = {
  conversation_id: string;
  message: {
    role: 'assistant';
    content: string;
    created_at: string;
  };
};

export type SendAiMessageInput = {
  message: string;
  conversationId?: string;
  timezone?: string;
};

export type SendAiMessageStreamInput = SendAiMessageInput & {
  signal?: AbortSignal;
};
