export type AiChatRequest = {
  message?: string;
  conversation_id?: string;
  timezone?: string;
  stream?: boolean;
};

export type StoredMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
};

export type ConversationSummaryRow = {
  id: string;
  summary: string;
  summarized_until_message_id: string | null;
  summarized_until_created_at: string | null;
  messages_count: number;
};
