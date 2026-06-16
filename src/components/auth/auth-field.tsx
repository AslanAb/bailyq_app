'use client';

import Feather from '@expo/vector-icons/Feather';
import { useState, type ComponentProps } from 'react';
import { Pressable } from 'react-native';
import { type Control, FieldPath, FieldValues, useController } from 'react-hook-form';

import { Input, InputField, InputSlot } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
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
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const { field, fieldState } = useController({
    control,
    name,
  });

  const isSecure = inputProps?.secureTextEntry === true;

  return (
    <VStack space="sm">
      {showLabel && !!label ? <Text className="text-sm text-typography-600">{label}</Text> : null}
      <Input
        size="lg"
        variant="outline"
        isInvalid={!!fieldState.error}
        className="h-[52px] rounded-2xl border bg-transparent"
        style={{
          borderWidth: 1,
          borderColor: fieldState.error ? ZhanekoColors.inputBorderError : ZhanekoColors.inputBorder,
        }}
      >
        <InputField
          {...inputProps}
          secureTextEntry={isSecure && !isPasswordVisible}
          value={typeof field.value === 'string' ? field.value : ''}
          onBlur={field.onBlur}
          onChangeText={(value) => field.onChange(transformValue ? transformValue(value) : value)}
          className="px-4 text-base text-typography-900 placeholder:text-typography-500"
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
