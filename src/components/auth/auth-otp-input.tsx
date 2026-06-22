import { useEffect, useRef } from 'react';
import { TextInput, View } from 'react-native';
import { type Control, FieldPath, FieldValues, useController } from 'react-hook-form';

import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { ZhanekoColors } from '@/src/theme/colors';

const OTP_LENGTH = 8;
const BOX_HEIGHT = 64;
const BOX_GAP = 10;
const BOX_MAX_WIDTH = 52;

function getOtpLayout(length: number) {
  if (length <= 6) {
    return { boxGap: BOX_GAP, boxMaxWidth: BOX_MAX_WIDTH, fontSize: 20 };
  }

  return { boxGap: 8, boxMaxWidth: 40, fontSize: 18 };
}

type AuthOtpInputProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  length?: number;
  autoFocus?: boolean;
};

export function AuthOtpInput<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  length = OTP_LENGTH,
  autoFocus = true,
}: AuthOtpInputProps<TFieldValues>) {
  const inputRefs = useRef<(TextInput | null)[]>([]);
  const { field, fieldState } = useController({
    control,
    name,
  });

  const code = typeof field.value === 'string' ? field.value : '';
  const digits = Array.from({ length }, (_, index) => code[index] ?? '');
  const { boxGap, boxMaxWidth, fontSize } = getOtpLayout(length);
  const borderColor = fieldState.error ? ZhanekoColors.inputBorderError : ZhanekoColors.inputBorder;

  const updateCode = (next: string) => {
    field.onChange(next.replace(/\D/g, '').slice(0, length));
  };

  const focusInput = (index: number) => {
    inputRefs.current[index]?.focus();
  };

  const handleChange = (index: number, text: string) => {
    const sanitized = text.replace(/\D/g, '');

    if (sanitized.length > 1) {
      updateCode(sanitized);
      focusInput(Math.min(sanitized.length, length) - 1);
      return;
    }

    if (!sanitized) {
      updateCode(code.slice(0, index) + code.slice(index + 1));
      return;
    }

    const next = `${code.slice(0, index)}${sanitized}${code.slice(index + 1)}`.slice(0, length);
    updateCode(next);

    if (index < length - 1) {
      focusInput(index + 1);
    }
  };

  const handleKeyPress = (index: number, key: string) => {
    if (key !== 'Backspace') {
      return;
    }

    if (digits[index]) {
      updateCode(code.slice(0, index) + code.slice(index + 1));
      return;
    }

    if (index > 0) {
      updateCode(code.slice(0, index - 1) + code.slice(index));
      focusInput(index - 1);
    }
  };

  useEffect(() => {
    if (!autoFocus) {
      return;
    }

    const timer = setTimeout(() => {
      focusInput(0);
    }, 300);

    return () => clearTimeout(timer);
  }, [autoFocus]);

  return (
    <VStack space="sm">
      <Text className="text-sm text-typography-600">{label}</Text>
      <View style={{ flexDirection: 'row', gap: boxGap, justifyContent: 'center' }}>
        {digits.map((digit, index) => (
          <TextInput
            key={index}
            ref={(ref) => {
              inputRefs.current[index] = ref;
            }}
            value={digit}
            onBlur={field.onBlur}
            onChangeText={(text) => handleChange(index, text)}
            onKeyPress={({ nativeEvent }) => handleKeyPress(index, nativeEvent.key)}
            keyboardType="number-pad"
            keyboardAppearance="dark"
            maxLength={index === 0 ? length : 1}
            selectTextOnFocus
            placeholder="0"
            placeholderTextColor={ZhanekoColors.textMuted}
            style={{
              flex: 1,
              height: BOX_HEIGHT,
              maxWidth: boxMaxWidth,
              borderRadius: 16,
              borderWidth: 1,
              borderColor,
              backgroundColor: 'transparent',
              color: ZhanekoColors.text,
              fontSize,
              fontWeight: '600',
              textAlign: 'center',
              paddingHorizontal: 0,
            }}
          />
        ))}
      </View>
      {!!fieldState.error?.message && (
        <Text className="text-sm text-error-500">{fieldState.error.message}</Text>
      )}
    </VStack>
  );
};
