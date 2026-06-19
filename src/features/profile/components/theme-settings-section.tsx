import { Pressable } from 'react-native';

import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useAppTheme } from '@/src/providers/theme-provider';
import { APP_THEME_OPTIONS, type AppThemeId } from '@/src/theme/themes';
import { ZhanekoColors } from '@/src/theme/colors';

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

export function ThemeSettingsSection() {
  const { setThemeId, themeId } = useAppTheme();

  const handleSelectTheme = (nextThemeId: AppThemeId) => {
    void setThemeId(nextThemeId);
  };

  return (
    <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
      <VStack space="md">
        <VStack space="xs">
          <Heading size="md" className="text-typography-900">
            Тема приложения
          </Heading>
          <Text className="text-sm text-typography-500">
            Тёмная — чёрный фон. Светлая — тёплая палитра Zhaneko с кремовым фоном и серыми
            карточками.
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
      </VStack>
    </Box>
  );
}
