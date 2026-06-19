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
  onPress,
  ...props
}: AuthButtonProps) {
  const isPrimary = variant === 'primary';
  const isDisabled = Boolean(disabled || loading);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      className={`h-[52px] w-full items-center justify-center rounded-full ${
        isPrimary ? 'bg-primary-500' : 'bg-background-100'
      } ${isDisabled ? 'opacity-40' : 'opacity-100'}`}
      onPress={onPress}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? ZhanekoColors.buttonPrimaryText : ZhanekoColors.text} />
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
