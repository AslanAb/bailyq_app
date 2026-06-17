import { useEffect, useState } from 'react';
import { Platform, TextInput, type TextInputProps } from 'react-native';

import { Box } from '@/components/ui/box';
import { ZhanekoColors } from '@/src/theme/colors';

const MIN_HEIGHT = 44;
const MAX_HEIGHT = 140;

type ChatMessageInputProps = Omit<TextInputProps, 'multiline' | 'textAlignVertical' | 'style'> & {
  value: string;
  onChangeText: (text: string) => void;
};

export function ChatMessageInput({
  value,
  onChangeText,
  placeholder = 'Задайте вопрос...',
  editable = true,
  maxLength = 2000,
  ...props
}: ChatMessageInputProps) {
  const [height, setHeight] = useState(MIN_HEIGHT);

  useEffect(() => {
    if (!value) {
      setHeight(MIN_HEIGHT - 16);
    }
  }, [value]);

  const fieldHeight = Math.min(Math.max(height, MIN_HEIGHT - 16), MAX_HEIGHT - 16);

  return (
    <Box
      className="flex-1 justify-center rounded-2xl border border-outline-200 bg-background-50 px-3 py-2"
      style={{ minHeight: MIN_HEIGHT, maxHeight: MAX_HEIGHT }}
    >
      <TextInput
        {...props}
        keyboardAppearance="dark"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        editable={editable}
        maxLength={maxLength}
        multiline
        scrollEnabled={fieldHeight >= MAX_HEIGHT - 16}
        textAlignVertical="top"
        blurOnSubmit={false}
        placeholderTextColor={ZhanekoColors.textMutedLight}
        style={{
          minHeight: MIN_HEIGHT - 16,
          maxHeight: MAX_HEIGHT - 16,
          height: fieldHeight,
          fontSize: 16,
          lineHeight: Platform.OS === 'ios' ? 22 : 24,
          color: ZhanekoColors.text,
          paddingTop: Platform.OS === 'ios' ? 4 : 0,
          paddingBottom: 0,
          paddingHorizontal: 0,
        }}
        onContentSizeChange={(event) => {
          const nextHeight = event.nativeEvent.contentSize.height + (Platform.OS === 'ios' ? 8 : 4);
          setHeight(Math.min(Math.max(nextHeight, MIN_HEIGHT - 16), MAX_HEIGHT - 16));
        }}
      />
    </Box>
  );
}
