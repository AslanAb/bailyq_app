import { ActivityIndicator, StyleSheet, Text, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '@/src/components/pressable-scale';
import { interFont } from '@/src/theme/typography';
import { ZhanekoColors } from '@/src/theme/colors';
type AuthButtonProps = PressableProps & {
  label: string;
  loading?: boolean;
  variant?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
};

export function AuthButton({
  label,
  loading = false,
  variant = 'primary',
  disabled,
  onPress,
  style,
  ...props
}: AuthButtonProps) {
  const isPrimary = variant === 'primary';
  const isDisabled = Boolean(disabled || loading);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      style={[
        styles.button,
        {
          backgroundColor: isPrimary
            ? ZhanekoColors.buttonPrimaryBg
            : ZhanekoColors.buttonSecondaryBg,
          borderWidth: isPrimary ? 0 : 2,
          borderColor: isPrimary ? 'transparent' : ZhanekoColors.text,
        },
        isDisabled ? styles.disabled : null,
        style,
      ]}
      onPress={onPress}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={isPrimary ? ZhanekoColors.buttonPrimaryText : ZhanekoColors.text} />
      ) : (
        <Text
          style={[
            styles.label,
            { color: isPrimary ? ZhanekoColors.buttonPrimaryText : ZhanekoColors.text },
          ]}
        >
          {label}
        </Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9999,
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    fontFamily: interFont('600'),
    fontSize: 16,
    fontWeight: '600',
  },
});
