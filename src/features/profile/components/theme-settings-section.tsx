import { Pressable, View } from 'react-native';

import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useAppTheme } from '@/src/providers/theme-provider';
import { ZhanekoColors } from '@/src/theme/colors';
import {
  ACCENT_TOKENS,
  APP_ACCENT_OPTIONS,
  APP_THEME_OPTIONS,
  type AppAccentId,
  type AppThemeId,
} from '@/src/theme/themes';

function ThemeOption({
  description,
  isDisabled,
  isSelected,
  label,
  onPress,
}: {
  description: string;
  isDisabled?: boolean;
  isSelected: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={isDisabled}
      onPress={onPress}
      className="rounded-2xl border px-4 py-4"
      style={{
        borderColor: isSelected ? ZhanekoColors.text : ZhanekoColors.inputBorder,
        backgroundColor: isSelected ? ZhanekoColors.segmentSelectedBg : 'transparent',
        opacity: isDisabled ? 0.45 : 1,
      }}
    >
      <VStack space="xs">
        <Text className="text-base font-medium text-typography-900">{label}</Text>
        <Text className="text-sm text-typography-500">{description}</Text>
      </VStack>
    </Pressable>
  );
}

function AccentDot({
  colorScheme,
  isSelected,
  accentId,
  onPress,
}: {
  colorScheme: 'dark' | 'light';
  isSelected: boolean;
  accentId: AppAccentId;
  onPress: () => void;
}) {
  const swatch = ACCENT_TOKENS[accentId][colorScheme].solid;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={8}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: isSelected ? ZhanekoColors.text : 'transparent',
      }}
    >
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          backgroundColor: swatch,
        }}
      />
    </Pressable>
  );
}

export function ThemeSettingsSection() {
  const { accentId, colorScheme, setAccentId, setThemeId, themeId } = useAppTheme();

  const handleSelectTheme = (nextThemeId: AppThemeId) => {
    void setThemeId(nextThemeId);
  };

  const handleSelectAccent = (nextAccentId: AppAccentId) => {
    void setAccentId(nextAccentId);
  };

  return (
    <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
      <VStack space="md">
        <VStack space="xs">
          <Heading size="md" className="text-typography-900">
            Тема приложения
          </Heading>
          <Text className="text-sm text-typography-500">
            Тёмная — глубокий тёмно-зелёный фон. Светлая — тёплая палитра Zhaneko со
            светлыми карточками.
          </Text>
        </VStack>

        <VStack space="sm">
          {APP_THEME_OPTIONS.map((option) => (
            <ThemeOption
              key={option.id}
              label={option.label}
              description={option.description}
              isDisabled={!option.available}
              isSelected={themeId === option.id}
              onPress={() => {
                handleSelectTheme(option.id);
              }}
            />
          ))}
        </VStack>

        <VStack space="xs">
          <Heading size="sm" className="text-typography-900">
            Цвет акцента
          </Heading>
          <Text className="text-sm text-typography-500">
            Красит кнопки и активные элементы. Доход и расход остаются зелёным и
            красным при любом цвете.
          </Text>
        </VStack>

        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          {APP_ACCENT_OPTIONS.map((option) => (
            <AccentDot
              key={option.id}
              accentId={option.id}
              colorScheme={colorScheme}
              isSelected={accentId === option.id}
              onPress={() => {
                handleSelectAccent(option.id);
              }}
            />
          ))}
        </View>
      </VStack>
    </Box>
  );
}
