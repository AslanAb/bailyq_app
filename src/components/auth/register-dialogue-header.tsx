import { AuthDialogueHeader } from '@/src/components/auth/auth-dialogue-header';

const USER_REPLY_BASE = 'Эм..\u00A0да.';

type RegisterDialogueHeaderProps = {
  emailValue: string;
};

export function RegisterDialogueHeader({ emailValue }: RegisterDialogueHeaderProps) {
  const userReplySuffix = emailValue.length > 0 ? ` Вот ${emailValue}` : '';

  return (
    <AuthDialogueHeader
      question="У тебя есть почта?"
      userReply={USER_REPLY_BASE}
      userReplySuffix={userReplySuffix}
    />
  );
}
