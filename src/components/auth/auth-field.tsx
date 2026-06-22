'use client';

import Feather from '@expo/vector-icons/Feather';
import { useMemo, useState, type ComponentProps } from 'react';
import { Platform, Pressable } from 'react-native';
import { type Control, FieldPath, FieldValues, useController } from 'react-hook-form';

import { Input, InputField, InputSlot } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  AUTH_FIELD_INPUT_LAYOUT_CLASS,
  AUTH_FIELD_INPUT_TEXT_LAYOUT_CLASS,
  AUTH_FIELD_LABEL_LAYOUT_CLASS,
  getAuthFieldColors,
} from '@/src/components/auth/auth-field-styles';
import { interFont } from '@/src/theme/typography';
import { useAppTheme } from '@/src/providers/theme-provider';
import { ZhanekoColors } from '@/src/theme/colors';

type InputFieldProps = Omit<
  ComponentProps<typeof InputField>,
  'value' | 'onChangeText' | 'onBlur'
>;

type AuthFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label?: string;
  showLabel?: boolean;
  helperText?: string;
  transformValue?: (value: string) => string;
  inputProps?: InputFieldProps;
};

export function AuthField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  showLabel = true,
  helperText,
  transformValue,
  inputProps,
}: AuthFieldProps<TFieldValues>) {
  const { colors } = useAppTheme();
  const authColors = useMemo(() => getAuthFieldColors(colors), [colors]);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const { field, fieldState } = useController({
    control,
    name,
  });

  const isSecure = inputProps?.secureTextEntry === true;
  const hasError = Boolean(fieldState.error);

  const labelStyle = useMemo(
    () => ({
      color: authColors.label,
      fontFamily: interFont('400'),
      fontSize: 13,
      fontWeight: '400' as const,
      lineHeight: 18,
    }),
    [authColors.label]
  );

  const inputStyle = useMemo(
    () => ({
      backgroundColor: authColors.background,
      borderColor: hasError ? ZhanekoColors.inputBorderError : authColors.border,
      borderWidth: 1,
      height: 52,
      borderRadius: 16,
    }),
    [authColors.background, authColors.border, hasError]
  );

  const inputFieldStyle = useMemo(
    () => ({
      color: authColors.text,
      fontFamily: interFont('400'),
      fontSize: 16,
      fontWeight: '400' as const,
      lineHeight: 22,
      paddingHorizontal: 16,
      flex: 1,
    }),
    [authColors.text]
  );

  return (
    <VStack space="sm">
      {showLabel && !!label ? (
        <Text
          className={Platform.OS === 'web' ? AUTH_FIELD_LABEL_LAYOUT_CLASS : undefined}
          style={labelStyle}
        >
          {label}
        </Text>
      ) : null}
      <Input
        size="md"
        variant="outline"
        isInvalid={hasError}
        className={
          Platform.OS === 'web'
            ? `${AUTH_FIELD_INPUT_LAYOUT_CLASS} !border web:data-[focus=true]:!ring-0 web:data-[focus=true]:!ring-transparent`
            : 'h-[52px] rounded-2xl border flex-row items-center overflow-hidden'
        }
        style={[
          inputStyle,
          Platform.OS === 'web'
            ? {
                borderColor: hasError ? ZhanekoColors.inputBorderError : authColors.border,
                backgroundColor: authColors.background,
              }
            : undefined,
        ]}
      >
        <InputField
          {...inputProps}
          secureTextEntry={isSecure && !isPasswordVisible}
          value={typeof field.value === 'string' ? field.value : ''}
          onBlur={field.onBlur}
          onChangeText={(value) => field.onChange(transformValue ? transformValue(value) : value)}
          placeholderTextColor={authColors.placeholder}
          className={Platform.OS === 'web' ? AUTH_FIELD_INPUT_TEXT_LAYOUT_CLASS : 'px-4 flex-1'}
          style={inputFieldStyle}
        />
        {isSecure ? (
          <InputSlot className="pr-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isPasswordVisible ? 'Скрыть пароль' : 'Показать пароль'}
              hitSlop={8}
              onPress={() => setIsPasswordVisible((visible) => !visible)}
            >
              <Feather
                name={isPasswordVisible ? 'eye-off' : 'eye'}
                size={18}
                color={ZhanekoColors.textMutedLight}
              />
            </Pressable>
          </InputSlot>
        ) : null}
      </Input>
      {!!fieldState.error?.message && (
        <Text className="text-sm text-error-500">{fieldState.error.message}</Text>
      )}
      {!!helperText && !fieldState.error?.message && (
        <Text className="text-xs text-typography-600">{helperText}</Text>
      )}
    </VStack>
  );
}
