import { DarkTheme, DefaultTheme, type Theme } from '@react-navigation/native';

import {
  APP_THEMES,
  DEFAULT_APP_ACCENT_ID,
  resolveThemeColors,
  type AppAccentId,
  type AppThemeId,
} from '@/src/theme/themes';

export function createNavigationTheme(
  themeId: AppThemeId,
  accentId: AppAccentId = DEFAULT_APP_ACCENT_ID
): Theme {
  const { colorScheme } = APP_THEMES[themeId];
  const colors = resolveThemeColors(themeId, accentId);
  const baseTheme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;

  return {
    ...baseTheme,
    dark: colorScheme === 'dark',
    colors: {
      ...baseTheme.colors,
      primary: colors.buttonPrimaryBg,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      notification: colors.text,
    },
  };
}

export const ZhanekoNavigationTheme = createNavigationTheme('dark');
