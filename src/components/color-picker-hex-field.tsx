import type { RefObject } from 'react';
import type { ColorPickerRef } from 'reanimated-color-picker';

import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';

type ColorPickerHexFieldProps = {
  value: string;
  onChange: (hex: string) => void;
  colorPickerRef?: RefObject<ColorPickerRef | null>;
};

export function ColorPickerHexField({ value, onChange, colorPickerRef }: ColorPickerHexFieldProps) {
  return (
    <VStack space="xs">
      <Text className="text-sm text-typography-500">HEX</Text>
      <Input size="lg" variant="outline">
        <InputField
          value={value}
          onChangeText={(text) => {
            const normalized = text.startsWith('#') ? text : `#${text}`;
            onChange(normalized);

            if (/^#[0-9a-f]{6}$/i.test(normalized)) {
              colorPickerRef?.current?.setColor(normalized, 0);
            }
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={7}
        />
      </Input>
    </VStack>
  );
}
