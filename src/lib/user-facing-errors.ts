const MESSAGE_MAP: Record<string, string> = {
  'email not confirmed': 'Подтвердите email кодом из письма.',
  'invalid login credentials': 'Неверный текущий пароль.',
  'new password should be different from the old password':
    'Новый пароль должен отличаться от текущего.',
  'income category with this name already exists': 'Вид дохода с таким названием уже существует.',
  'expense category with this name already exists': 'Вид расхода с таким названием уже существует.',
  'obligation type with this name already exists':
    'Вид обязательного платежа с таким названием уже существует.',
  'obligation with this name already exists': 'Обязательный платеж с таким названием уже существует.',
  'вид дохода с таким названием уже существует.': 'Вид дохода с таким названием уже существует.',
  'вид расхода с таким названием уже существует.': 'Вид расхода с таким названием уже существует.',
  'вид обязательного платежа с таким названием уже существует.':
    'Вид обязательного платежа с таким названием уже существует.',
  'обязательный платеж с таким названием уже существует.':
    'Обязательный платеж с таким названием уже существует.',
  'daily_ai_limit_reached': 'Дневной лимит AI-сообщений исчерпан.',
  'дневной лимит ai-сообщений исчерпан.': 'Дневной лимит AI-сообщений исчерпан.',
};

export function getUserFacingErrorMessage(input: unknown) {
  if (!input) {
    return undefined;
  }

  const rawMessage =
    typeof input === 'string'
      ? input
      : typeof input === 'object' && input !== null && 'message' in input
        ? String((input as { message?: unknown }).message ?? '')
        : String(input);

  const normalizedKey = rawMessage.trim().toLowerCase();

  return MESSAGE_MAP[normalizedKey] ?? rawMessage;
}

function getRawErrorMessage(input: unknown) {
  if (!input) {
    return '';
  }

  if (typeof input === 'string') {
    return input.trim();
  }

  if (typeof input === 'object' && input !== null && 'message' in input) {
    return String((input as { message?: unknown }).message ?? '').trim();
  }

  return String(input).trim();
}

export function isInvalidLoginCredentialsError(input: unknown) {
  return getRawErrorMessage(input).toLowerCase() === 'invalid login credentials';
}
