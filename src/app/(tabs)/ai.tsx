import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';

import Feather from '@expo/vector-icons/Feather';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { aiQueryKeys, useAiConversationsQuery, useAiMessagesQuery, usePrefetchAiFinancialSnapshot } from '@/src/features/ai/ai.queries';
import { useDeleteAiConversationMutation } from '@/src/features/ai/ai.mutations';
import { sendAiMessageStream } from '@/src/features/ai/ai.repository';
import { AiConversation, AiMessage } from '@/src/features/ai/ai.types';
import { ConfirmDialog } from '@/src/components/confirm-dialog';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';

type ChatListItem = AiMessage & {
  isPending?: boolean;
  isStreaming?: boolean;
};

const isWeb = Platform.OS === 'web';

const messagesContentContainerStyle = {
  flexGrow: 1,
  paddingHorizontal: 24,
  paddingTop: 16,
  paddingBottom: 16,
} as const;

const conversationsContentContainerStyle = {
  paddingRight: 8,
  alignItems: 'center' as const,
};

function MessageSeparator() {
  return <Box className="h-3" />;
}

function getConversationLabel(title: string | null) {
  const normalized = title?.trim();
  return normalized || 'Новый чат';
}

function MessageBubble({ message }: { message: ChatListItem }) {
  const isUser = message.role === 'user';

  return (
    <Box className={isUser ? 'items-end' : 'items-start'}>
      <Box
        className={`max-w-[88%] rounded-2xl px-4 py-3 ${
          isUser ? 'bg-primary-600' : 'border border-outline-200 bg-background-50'
        } ${message.isPending ? 'opacity-70' : ''}`}
      >
        <Text className={`text-sm leading-5 ${isUser ? 'text-white' : 'text-typography-900'}`}>
          {message.content}
          {message.isStreaming ? ' ▍' : ''}
        </Text>
      </Box>
    </Box>
  );
}

function EmptyChatState() {
  return (
    <Box className="flex-1 justify-center px-1 py-4">
      <Text className="text-center text-sm text-typography-500">
        Спросите о балансе, свободных деньгах, обязательствах или безопасных тратах. Ответы
        строятся на ваших реальных данных.
      </Text>
    </Box>
  );
}

export default function AiScreen() {
  const queryClient = useQueryClient();
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [pendingUserMessage, setPendingUserMessage] = useState<string | null>(null);
  const [streamingAssistantText, setStreamingAssistantText] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState<AiConversation | null>(null);
  const listRef = useRef<FlatList<ChatListItem>>(null);
  const webMessagesScrollRef = useRef<ScrollView>(null);
  const streamAbortRef = useRef<AbortController | null>(null);

  usePrefetchAiFinancialSnapshot();
  const deleteConversationMutation = useDeleteAiConversationMutation();

  const {
    data: conversations,
    error: conversationsError,
    isLoading: isConversationsLoading,
    refetch: refetchConversations,
  } = useAiConversationsQuery();
  const {
    data: messages,
    error: messagesError,
    isLoading: isMessagesLoading,
    refetch: refetchMessages,
  } = useAiMessagesQuery(activeConversationId);

  const isSending = isStreaming;

  const displayedMessages = useMemo(() => {
    const base = (messages ?? []).filter((message) => message.role !== 'system') as ChatListItem[];

    const shouldShowPendingUser =
      Boolean(pendingUserMessage) &&
      !base.some((item) => item.role === 'user' && item.content === pendingUserMessage);

    const withPendingUser = shouldShowPendingUser
      ? [
          ...base,
          {
            id: 'pending-user-message',
            role: 'user' as const,
            content: pendingUserMessage!,
            metadata: {},
            created_at: new Date().toISOString(),
            isPending: true,
          },
        ]
      : base;

    if (!streamingAssistantText) {
      return withPendingUser;
    }

    const lastMessage = withPendingUser[withPendingUser.length - 1];

    if (
      lastMessage?.role === 'assistant' &&
      lastMessage.content === streamingAssistantText &&
      !lastMessage.isPending
    ) {
      return withPendingUser;
    }

    return [
      ...withPendingUser,
      {
        id: 'streaming-assistant-message',
        role: 'assistant' as const,
        content: streamingAssistantText,
        metadata: {},
        created_at: new Date().toISOString(),
        isStreaming: true,
      },
    ];
  }, [messages, pendingUserMessage, streamingAssistantText]);

  const scrollToBottom = useCallback(() => {
    if (displayedMessages.length === 0) {
      return;
    }

    requestAnimationFrame(() => {
      if (isWeb) {
        webMessagesScrollRef.current?.scrollToEnd({ animated: true });
        return;
      }

      listRef.current?.scrollToEnd({ animated: true });
    });
  }, [displayedMessages.length]);

  useEffect(() => {
    scrollToBottom();
  }, [displayedMessages.length, streamingAssistantText, isStreaming, scrollToBottom]);

  useEffect(() => {
    const error = conversationsError ?? (isStreaming ? null : messagesError);

    if (error) {
      showErrorToast({
        text1: 'Ошибка AI-чата',
        text2: error.message,
      });
    }
  }, [conversationsError, isStreaming, messagesError]);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  const { isRefreshing, onRefresh } = useScreenRefresh(async () => {
    await refetchConversations();

    if (activeConversationId) {
      await refetchMessages();
    }
  });

  const handleStartNewChat = useCallback(() => {
    streamAbortRef.current?.abort();
    setActiveConversationId(null);
    setDraft('');
    setPendingUserMessage(null);
    setStreamingAssistantText(null);
    setIsStreaming(false);
  }, []);

  const confirmDeleteConversation = useCallback(
    async (conversation: AiConversation) => {
      const deletedConversationId = conversation.id;

      try {
        streamAbortRef.current?.abort();
        await deleteConversationMutation.mutateAsync(deletedConversationId);
        setConversationToDelete(null);

        if (activeConversationId === deletedConversationId) {
          handleStartNewChat();
        }

        showSuccessToast({
          text1: 'Готово',
          text2: 'Чат удалён.',
        });
      } catch (error) {
        showErrorToast({
          text1: 'Не удалось удалить чат',
          text2: error instanceof Error ? error.message : 'Неизвестная ошибка.',
        });
      }
    },
    [activeConversationId, deleteConversationMutation, handleStartNewChat]
  );

  const handleRequestDeleteConversation = useCallback(
    (conversation: AiConversation) => {
      if (isStreaming) {
        return;
      }

      if (isWeb) {
        setConversationToDelete(conversation);
        return;
      }

      Alert.alert(
        'Удалить чат?',
        `«${getConversationLabel(conversation.title)}» будет удалён без возможности восстановления.`,
        [
          { style: 'cancel', text: 'Отмена' },
          {
            style: 'destructive',
            text: 'Удалить',
            onPress: () => {
              void confirmDeleteConversation(conversation);
            },
          },
        ]
      );
    },
    [confirmDeleteConversation, isStreaming]
  );

  const handleSendMessage = useCallback(
    (rawMessage: string) => {
      const message = rawMessage.trim();

      if (!message || isStreaming) {
        return;
      }

      streamAbortRef.current?.abort();
      const abortController = new AbortController();
      streamAbortRef.current = abortController;

      setPendingUserMessage(message);
      setStreamingAssistantText(null);
      setIsStreaming(true);
      setDraft('');

      let resolvedConversationId = activeConversationId;

      void sendAiMessageStream(
        {
          message,
          conversationId: activeConversationId ?? undefined,
          signal: abortController.signal,
        },
        {
          onMeta: (conversationId) => {
            resolvedConversationId = conversationId;
            setActiveConversationId(conversationId);
          },
          onDelta: (_delta, fullText) => {
            setStreamingAssistantText(fullText);
          },
          onDone: (response) => {
            void (async () => {
              const conversationId = response.conversation_id;

              queryClient.setQueryData<AiMessage[]>(
                aiQueryKeys.messages(conversationId),
                (currentMessages) => {
                  const existingMessages = currentMessages ?? [];
                  const hasAssistant = existingMessages.some(
                    (item) =>
                      item.role === 'assistant' &&
                      item.content === response.message.content &&
                      item.created_at === response.message.created_at
                  );

                  if (hasAssistant) {
                    return existingMessages;
                  }

                  const nextMessages = [...existingMessages];
                  const hasUserMessage = existingMessages.some(
                    (item) => item.role === 'user' && item.content === message
                  );

                  if (!hasUserMessage) {
                    nextMessages.push({
                      id: `optimistic-user-${Date.now()}`,
                      role: 'user',
                      content: message,
                      metadata: {},
                      created_at: new Date().toISOString(),
                    });
                  }

                  nextMessages.push({
                    id: `optimistic-assistant-${Date.now()}`,
                    role: 'assistant',
                    content: response.message.content,
                    metadata: {},
                    created_at: response.message.created_at,
                  });

                  return nextMessages;
                }
              );

              setActiveConversationId(conversationId);
              setPendingUserMessage(null);
              setStreamingAssistantText(null);
              setIsStreaming(false);

              try {
                await Promise.all([
                  queryClient.invalidateQueries({ queryKey: aiQueryKeys.conversations }),
                  queryClient.invalidateQueries({
                    queryKey: aiQueryKeys.messages(conversationId),
                  }),
                  queryClient.invalidateQueries({ queryKey: aiQueryKeys.snapshotPrefetch }),
                ]);

                if (resolvedConversationId && resolvedConversationId !== conversationId) {
                  await queryClient.invalidateQueries({
                    queryKey: aiQueryKeys.messages(resolvedConversationId),
                  });
                }

                await queryClient.refetchQueries({
                  queryKey: aiQueryKeys.messages(conversationId),
                });
              } catch (syncError) {
                const syncMessage =
                  syncError instanceof Error
                    ? syncError.message
                    : 'Не удалось обновить историю чата.';

                showErrorToast({
                  text1: 'Не удалось обновить чат',
                  text2: syncMessage,
                });
              }
            })();
          },
        }
      ).catch((error: Error) => {
        if (abortController.signal.aborted || error.name === 'AbortError') {
          return;
        }

        setPendingUserMessage(null);
        setStreamingAssistantText(null);
        setIsStreaming(false);
        setDraft(message);
        showErrorToast({
          text1: 'Не удалось получить ответ',
          text2: error.message,
        });
      });
    },
    [activeConversationId, isStreaming, queryClient]
  );

  const showEmptyState = !activeConversationId && displayedMessages.length === 0 && !isStreaming;
  const showMessagesLoader = Boolean(activeConversationId) && isMessagesLoading && !messages?.length;
  const showInitialThinking =
    isStreaming && streamingAssistantText === null && Boolean(pendingUserMessage);

  return (
    <>
      <ConfirmDialog
        cancelLabel="Отмена"
        confirmLabel="Удалить"
        destructive
        isConfirming={deleteConversationMutation.isPending}
        message={
          conversationToDelete
            ? `«${getConversationLabel(conversationToDelete.title)}» будет удалён без возможности восстановления.`
            : 'Чат будет удалён без возможности восстановления.'
        }
        title="Удалить чат?"
        visible={Boolean(conversationToDelete)}
        onCancel={() => setConversationToDelete(null)}
        onConfirm={() => {
          if (conversationToDelete) {
            void confirmDeleteConversation(conversationToDelete);
          }
        }}
      />
      <SafeAreaView className="flex-1 bg-background-0" edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <VStack className="flex-1">
          <Box className="border-b border-outline-100 px-6 pb-4 pt-2">
            <VStack space="md">
              <Box className="flex-row items-start justify-between gap-3">
                <VStack space="xs" className="flex-1">
                  <Heading size="2xl" className="text-typography-900">
                    AI-помощник
                  </Heading>
                  <Text className="text-sm text-typography-500">
                    Финансовые ответы на основе ваших данных
                  </Text>
                </VStack>
                <Button
                  size="sm"
                  variant="outline"
                  action="secondary"
                  onPress={handleStartNewChat}
                  className="rounded-full"
                >
                  <Feather name="plus" size={16} color="#2563eb" />
                  <ButtonText className="ml-1 text-primary-600">Новый</ButtonText>
                </Button>
              </Box>

              <ScrollView
                horizontal
                nestedScrollEnabled={!isWeb}
                showsHorizontalScrollIndicator={false}
                style={isWeb ? { flexGrow: 0, maxWidth: '100%' } : { flexGrow: 0 }}
                contentContainerStyle={conversationsContentContainerStyle}
              >
                {isConversationsLoading ? (
                  <Box className="rounded-full border border-outline-200 px-4 py-2">
                    <Text className="text-sm text-typography-500">Загрузка чатов...</Text>
                  </Box>
                ) : null}

                {(conversations ?? []).map((conversation) => {
                  const isActive = conversation.id === activeConversationId;

                  return (
                    <Box
                      key={conversation.id}
                      className={`mr-2 flex-row items-center self-center rounded-full border py-2 pl-4 pr-2 ${
                        isActive
                          ? 'border-primary-600 bg-primary-50'
                          : 'border-outline-200 bg-background-50'
                      }`}
                    >
                      <Pressable
                        disabled={isStreaming}
                        onPress={() => {
                          streamAbortRef.current?.abort();
                          setActiveConversationId(conversation.id);
                          setPendingUserMessage(null);
                          setStreamingAssistantText(null);
                          setIsStreaming(false);
                        }}
                        className="max-w-40 shrink"
                      >
                        <Text
                          isTruncated
                          className={`text-sm ${
                            isActive ? 'font-semibold text-primary-700' : 'text-typography-700'
                          }`}
                          {...(isWeb ? {} : { numberOfLines: 1 })}
                        >
                          {getConversationLabel(conversation.title)}
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={isStreaming || deleteConversationMutation.isPending}
                        onPress={() => handleRequestDeleteConversation(conversation)}
                        accessibilityLabel="Удалить чат"
                        className="ml-1 rounded-full p-1"
                        hitSlop={8}
                      >
                        <Feather
                          name="x"
                          size={14}
                          color={isActive ? '#1d4ed8' : '#6b7280'}
                        />
                      </Pressable>
                    </Box>
                  );
                })}
              </ScrollView>
            </VStack>
          </Box>

          <Box className="min-h-0 flex-1">
            {isWeb ? (
              <ScrollView
                ref={webMessagesScrollRef}
                style={{ flex: 1 }}
                contentContainerStyle={
                  displayedMessages.length === 0
                    ? messagesContentContainerStyle
                    : { ...messagesContentContainerStyle, flexGrow: 0 }
                }
                onContentSizeChange={scrollToBottom}
                keyboardShouldPersistTaps="handled"
              >
                {showMessagesLoader ? (
                  <Box className="flex-1 items-center justify-center py-12">
                    <ActivityIndicator size="small" color="#2563eb" />
                  </Box>
                ) : displayedMessages.length === 0 && showEmptyState ? (
                  <EmptyChatState />
                ) : (
                  displayedMessages.map((item, index) => (
                    <Box key={item.id}>
                      {index > 0 ? <MessageSeparator /> : null}
                      <MessageBubble message={item} />
                    </Box>
                  ))
                )}

                {showInitialThinking ? (
                  <>
                    {displayedMessages.length > 0 ? <MessageSeparator /> : null}
                    <Box className="items-start">
                      <Box className="flex-row items-center gap-2 rounded-2xl border border-outline-200 bg-background-50 px-4 py-3">
                        <ActivityIndicator size="small" color="#2563eb" />
                        <Text className="text-sm text-typography-500">Думаю...</Text>
                      </Box>
                    </Box>
                  </>
                ) : null}
              </ScrollView>
            ) : (
              <FlatList
                ref={listRef}
                data={displayedMessages}
                keyExtractor={(item) => item.id}
                style={{ flex: 1 }}
                contentContainerStyle={
                  displayedMessages.length === 0
                    ? messagesContentContainerStyle
                    : { ...messagesContentContainerStyle, flexGrow: 0 }
                }
                ItemSeparatorComponent={MessageSeparator}
                refreshControl={
                  <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => {
                      void onRefresh();
                    }}
                    tintColor="#2563eb"
                    colors={['#2563eb']}
                  />
                }
                ListEmptyComponent={
                  showMessagesLoader ? (
                    <Box className="flex-1 items-center justify-center py-12">
                      <ActivityIndicator size="small" color="#2563eb" />
                    </Box>
                  ) : showEmptyState ? (
                    <EmptyChatState />
                  ) : null
                }
                ListFooterComponent={
                  showInitialThinking ? (
                    <Box className="items-start">
                      <Box className="flex-row items-center gap-2 rounded-2xl border border-outline-200 bg-background-50 px-4 py-3">
                        <ActivityIndicator size="small" color="#2563eb" />
                        <Text className="text-sm text-typography-500">Думаю...</Text>
                      </Box>
                    </Box>
                  ) : null
                }
                renderItem={({ item }) => <MessageBubble message={item} />}
                onContentSizeChange={scrollToBottom}
              />
            )}
          </Box>

          <Box className="border-t border-outline-100 px-6 pb-4 pt-3">
            <Box className="flex-row items-end gap-3">
              <Input className="flex-1 rounded-2xl bg-background-50" size="lg">
                <InputField
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="Задайте вопрос..."
                  multiline
                  maxLength={2000}
                  editable={!isSending}
                  onSubmitEditing={() => handleSendMessage(draft)}
                  blurOnSubmit={false}
                />
              </Input>
              <Pressable
                disabled={!draft.trim() || isSending}
                onPress={() => handleSendMessage(draft)}
                className={`h-12 w-12 items-center justify-center rounded-full ${
                  !draft.trim() || isSending ? 'bg-background-200' : 'bg-primary-600'
                }`}
              >
                {isSending ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <FontAwesome6
                    name="paper-plane"
                    size={16}
                    color={!draft.trim() ? '#9ca3af' : '#ffffff'}
                  />
                )}
              </Pressable>
            </Box>
          </Box>
        </VStack>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </>
  );
}
