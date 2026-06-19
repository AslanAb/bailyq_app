import { buildChatSystemPrompt } from './zhaneko-persona.ts';

export const SYSTEM_PROMPT = buildChatSystemPrompt();

export const SUMMARY_PROMPT = `Сделай краткое summary финансового диалога для будущего AI-ассистента.

Важно сохранить:
- цели пользователя
- финансовые правила, которые обсуждали
- важные решения
- контекст прошлых вопросов
- предупреждения ассистента
- повторяющиеся темы

Не сохраняй:
- лишнюю болтовню
- повторы
- неважные детали

Пиши на русском.
Максимум 1500 символов.`;

export function buildSummaryUserContent(params: {
  existingSummary: string | null;
  messagesText: string;
}) {
  if (params.existingSummary) {
    return `Old summary:
${params.existingSummary}

New messages:
${params.messagesText}

Сделай обновленное summary.`;
  }

  return `${SUMMARY_PROMPT}

Messages:
${params.messagesText}`;
}
