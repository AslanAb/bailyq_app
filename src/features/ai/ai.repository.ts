import { Platform } from 'react-native';

import {
  AiChatResponse,
  AiConversation,
  AiMessage,
  SendAiMessageInput,
  SendAiMessageStreamInput,
} from '@/src/features/ai/ai.types';
import { resolveSupabaseAnonKey, resolveSupabaseUrl } from '@/src/lib/supabase-env';
import { supabase } from '@/src/lib/supabase';

type AiFunctionErrorBody = {
  error?: string;
  message?: string;
};

type AiStreamEvent =
  | {
      type: 'meta';
      conversation_id: string;
    }
  | {
      type: 'delta';
      content: string;
    }
  | {
      type: 'done';
      conversation_id: string;
      message: AiChatResponse['message'];
    }
  | {
      type: 'error';
      error?: string;
      message?: string;
    };

function getDeviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

function getAiChatEndpoint() {
  return `${resolveSupabaseUrl()}/functions/v1/ai-chat`;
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

function supportsResponseBodyStreaming(response: Response) {
  return typeof response.body?.getReader === 'function';
}

function createSseParser() {
  let buffer = '';

  return {
    push(chunk: string) {
      buffer += chunk;
      const events: AiStreamEvent[] = [];

      while (true) {
        const boundary = buffer.indexOf('\n\n');

        if (boundary === -1) {
          break;
        }

        const part = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);

        const line = part
          .split('\n')
          .map((item) => item.trim())
          .find((item) => item.startsWith('data:'));

        if (!line) {
          continue;
        }

        const payload = line.slice(5).trim();

        if (!payload) {
          continue;
        }

        try {
          events.push(JSON.parse(payload) as AiStreamEvent);
        } catch {
          // Ignore malformed chunks until more data arrives.
        }
      }

      return events;
    },
    flush() {
      if (!buffer.trim()) {
        return [] as AiStreamEvent[];
      }

      const events = createSseParser().push(`${buffer}\n\n`);
      buffer = '';
      return events;
    },
  };
}

function parseSseEvents(buffer: string) {
  const parser = createSseParser();
  return [...parser.push(buffer), ...parser.flush()];
}

function processStreamEvents(
  events: AiStreamEvent[],
  handlers: {
    onMeta?: (conversationId: string) => void;
    onDelta: (delta: string, fullText: string) => void;
    onDone: (response: AiChatResponse) => void;
  },
  state: { fullText: string; finished: boolean }
) {
  for (const event of events) {
    if (event.type === 'meta') {
      handlers.onMeta?.(event.conversation_id);
      continue;
    }

    if (event.type === 'delta') {
      state.fullText += event.content;
      handlers.onDelta(event.content, state.fullText);
      continue;
    }

    if (event.type === 'error') {
      throw new Error(event.message ?? event.error ?? 'Ошибка AI-сервиса.');
    }

    if (event.type === 'done') {
      handlers.onDone({
        conversation_id: event.conversation_id,
        message: event.message,
      });
      state.finished = true;
      return;
    }
  }
}

async function consumeSseResponse(
  response: Response,
  handlers: {
    onMeta?: (conversationId: string) => void;
    onDelta: (delta: string, fullText: string) => void;
    onDone: (response: AiChatResponse) => void;
  }
) {
  const state = { fullText: '', finished: false };
  const parser = createSseParser();

  const handleEvents = (events: AiStreamEvent[]) => {
    processStreamEvents(events, handlers, state);
  };

  if (!supportsResponseBodyStreaming(response)) {
    handleEvents(parseSseEvents(await response.text()));

    if (state.finished) {
      return;
    }

    throw new Error('Поток AI завершился без финального ответа.');
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    handleEvents(parser.push(decoder.decode(value, { stream: true })));

    if (state.finished) {
      return;
    }
  }

  handleEvents(parser.flush());

  if (state.finished) {
    return;
  }

  throw new Error('Поток AI завершился без финального ответа.');
}

async function consumeSseViaXhr(
  params: {
    url: string;
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
  },
  handlers: {
    onMeta?: (conversationId: string) => void;
    onDelta: (delta: string, fullText: string) => void;
    onDone: (response: AiChatResponse) => void;
  }
) {
  const state = { fullText: '', finished: false };
  const parser = createSseParser();

  const handleEvents = (events: AiStreamEvent[]) => {
    processStreamEvents(events, handlers, state);
  };

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let lastProcessedIndex = 0;
    let settled = false;

    const finish = (error?: Error) => {
      if (settled) {
        return;
      }

      settled = true;

      if (error) {
        reject(error);
        return;
      }

      resolve();
    };

    const processResponseText = () => {
      const nextChunk = xhr.responseText.slice(lastProcessedIndex);

      if (!nextChunk) {
        return;
      }

      lastProcessedIndex = xhr.responseText.length;
      handleEvents(parser.push(nextChunk));
    };

    xhr.open('POST', params.url);

    for (const [key, value] of Object.entries(params.headers)) {
      xhr.setRequestHeader(key, value);
    }

    xhr.responseType = 'text';

    xhr.onprogress = () => {
      if (xhr.status >= 400) {
        return;
      }

      processResponseText();
    };

    xhr.onload = () => {
      if (xhr.status >= 400) {
        try {
          const payload = JSON.parse(xhr.responseText) as AiFunctionErrorBody;
          finish(new Error(payload.message ?? payload.error ?? 'Ошибка AI-сервиса.'));
        } catch {
          finish(new Error(xhr.responseText || 'Ошибка AI-сервиса.'));
        }
        return;
      }

      processResponseText();
      handleEvents(parser.flush());

      if (!state.finished) {
        finish(new Error('Поток AI завершился без финального ответа.'));
        return;
      }

      finish();
    };

    xhr.onerror = () => {
      finish(new Error('Ошибка сети при обращении к AI-сервису.'));
    };

    xhr.onabort = () => {
      if (params.signal?.aborted) {
        finish(new DOMException('Aborted', 'AbortError'));
        return;
      }

      if (!state.finished) {
        finish(new Error('Поток AI завершился без финального ответа.'));
      }
    };

    if (params.signal) {
      if (params.signal.aborted) {
        finish(new DOMException('Aborted', 'AbortError'));
        return;
      }

      params.signal.addEventListener(
        'abort',
        () => {
          xhr.abort();
        },
        { once: true }
      );
    }

    xhr.send(params.body);
  });
}

async function consumeJsonResponse(
  response: Response,
  handlers: {
    onMeta?: (conversationId: string) => void;
    onDelta: (delta: string, fullText: string) => void;
    onDone: (response: AiChatResponse) => void;
  }
) {
  const payload = (await response.json()) as AiChatResponse & AiFunctionErrorBody;

  if (payload.error) {
    throw new Error(payload.message ?? payload.error);
  }

  if (!payload.conversation_id || !payload.message?.content) {
    throw new Error('Некорректный ответ AI-сервиса.');
  }

  handlers.onMeta?.(payload.conversation_id);
  handlers.onDelta(payload.message.content, payload.message.content);
  handlers.onDone(payload);
}

export async function prefetchAiFinancialSnapshot(timezone?: string) {
  const resolvedTimezone = timezone ?? getDeviceTimezone();

  const { data, error } = await supabase.rpc('get_ai_financial_snapshot', {
    p_timezone: resolvedTimezone ?? null,
  });

  if (error) {
    throw error;
  }

  return data ?? null;
}

export async function sendAiMessageStream(
  input: SendAiMessageStreamInput,
  handlers: {
    onMeta?: (conversationId: string) => void;
    onDelta: (delta: string, fullText: string) => void;
    onDone: (response: AiChatResponse) => void;
  }
) {
  const timezone = input.timezone ?? getDeviceTimezone();
  const accessToken = await getAccessToken();
  const requestBody = JSON.stringify({
    message: input.message,
    conversation_id: input.conversationId,
    timezone,
    stream: true,
  });
  const requestHeaders = {
    Authorization: `Bearer ${accessToken}`,
    apikey: resolveSupabaseAnonKey(),
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };

  if (Platform.OS !== 'web') {
    await consumeSseViaXhr(
      {
        url: getAiChatEndpoint(),
        headers: requestHeaders,
        body: requestBody,
        signal: input.signal,
      },
      handlers
    );
    return;
  }

  const response = await fetch(getAiChatEndpoint(), {
    method: 'POST',
    headers: requestHeaders,
    body: requestBody,
    signal: input.signal,
  });

  const contentType = response.headers.get('content-type') ?? '';

  if (!response.ok) {
    let errorMessage = 'Ошибка AI-сервиса.';

    try {
      const payload = (await response.json()) as AiFunctionErrorBody;
      errorMessage = payload.message ?? payload.error ?? errorMessage;
    } catch {
      errorMessage = (await response.text()) || errorMessage;
    }

    throw new Error(errorMessage);
  }

  if (contentType.includes('text/event-stream')) {
    await consumeSseResponse(response, handlers);
    return;
  }

  await consumeJsonResponse(response, handlers);
}

export async function sendAiMessage(input: SendAiMessageInput): Promise<AiChatResponse> {
  let result: AiChatResponse | null = null;

  await sendAiMessageStream(input, {
    onDone: (response) => {
      result = response;
    },
  });

  if (!result) {
    throw new Error('Пустой ответ AI-сервиса.');
  }

  return result;
}

export async function getAiConversations(): Promise<AiConversation[]> {
  const { data, error } = await supabase
    .from('ai_conversations')
    .select('id, title, created_at, updated_at')
    .order('updated_at', { ascending: false });

  if (error) {
    throw error;
  }

  return (data ?? []) as AiConversation[];
}

export async function getAiMessages(conversationId: string): Promise<AiMessage[]> {
  const { data, error } = await supabase
    .from('ai_messages')
    .select('id, role, content, metadata, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) {
    throw error;
  }

  return (data ?? []) as AiMessage[];
}

export async function deleteAiConversation(conversationId: string) {
  const { error } = await supabase.from('ai_conversations').delete().eq('id', conversationId);

  if (error) {
    throw error;
  }
}
