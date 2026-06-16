import { DarkTheme, type Theme } from '@react-navigation/native';

import { ZhanekoColors } from '@/src/theme/colors';

export const ZhanekoNavigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: ZhanekoColors.text,
    background: ZhanekoColors.background,
    card: ZhanekoColors.background,
    text: ZhanekoColors.text,
    border: ZhanekoColors.border,
    notification: ZhanekoColors.text,
  },
};
