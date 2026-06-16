import { ActivityIndicator, type PressableProps } from 'react-native';

import { Text } from '@/components/ui/text';
import { PressableScale } from '@/src/components/pressable-scale';
import { ZhanekoColors } from '@/src/theme/colors';

type AuthButtonProps = PressableProps & {
  label: string;
  loading?: boolean;
  variant?: 'primary' | 'secondary';
};

export function AuthButton({
  label,
  loading = false,
  variant = 'primary',
  disabled,
  ...props
}: AuthButtonProps) {
  const isPrimary = variant === 'primary';

  return (
    <PressableScale
      accessibilityRole="button"
      disabled={disabled || loading}
      className={`h-[52px] w-full items-center justify-center rounded-full ${
        isPrimary ? 'bg-white' : 'bg-background-50'
      } ${disabled || loading ? 'opacity-40' : 'opacity-100'}`}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? ZhanekoColors.background : ZhanekoColors.text} />
      ) : (
        <Text
          className={`text-base font-semibold ${isPrimary ? 'text-typography-0' : 'text-typography-900'}`}
        >
          {label}
        </Text>
      )}
    </PressableScale>
  );
}
