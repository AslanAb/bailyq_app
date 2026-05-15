'use client';

import type { ComponentProps } from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { useController } from 'react-hook-form';

import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';

type InputFieldProps = Omit<
  ComponentProps<typeof InputField>,
  'value' | 'onChangeText' | 'onBlur'
>;

type FormInputFieldProps<TFieldValues extends FieldValues> = {
  control: Control<TFieldValues>;
  name: FieldPath<TFieldValues>;
  label: string;
  helperText?: string;
  transformValue?: (value: string) => string;
  size?: ComponentProps<typeof Input>['size'];
  variant?: ComponentProps<typeof Input>['variant'];
  inputProps?: InputFieldProps;
};

export function FormInputField<TFieldValues extends FieldValues>({
  control,
  name,
  label,
  helperText,
  transformValue,
  size = 'lg',
  variant = 'outline',
  inputProps,
}: FormInputFieldProps<TFieldValues>) {
  const { field, fieldState } = useController({
    control,
    name,
  });

  return (
    <VStack space="xs">
      <Text className="text-sm text-typography-500">{label}</Text>
      <Input size={size} variant={variant} isInvalid={!!fieldState.error}>
        <InputField
          {...inputProps}
          value={typeof field.value === 'string' ? field.value : ''}
          onBlur={field.onBlur}
          onChangeText={(value) => field.onChange(transformValue ? transformValue(value) : value)}
        />
      </Input>
      {!!fieldState.error?.message && (
        <Text className="text-sm text-error-600">{fieldState.error.message}</Text>
      )}
      {!!helperText && <Text className="text-xs text-typography-500">{helperText}</Text>}
    </VStack>
  );
}
