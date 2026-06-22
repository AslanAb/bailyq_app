import { DarkTheme, DefaultTheme, type Theme } from '@react-navigation/native';

import { APP_THEMES, type AppThemeId } from '@/src/theme/themes';

export function createNavigationTheme(themeId: AppThemeId): Theme {
  const { colors, colorScheme } = APP_THEMES[themeId];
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
