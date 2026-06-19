/** Базовая палитра Zhaneko. */
export const ZHANEKO_PALETTE = {
  white: '#FAFAFA',
  gray: '#D0D2CF',
  darkGray: '#575C55',
  lightBrown: '#86612F',
  brown: '#52311B',
} as const;

export const ZHANEKO_PALETTE_RGB = {
  white: '250 250 250',
  gray: '208 210 207',
  darkGray: '87 92 85',
  lightBrown: '134 97 47',
  brown: '82 49 27',
} as const;

export type AppThemeId = 'dark' | 'light' | 'custom';

export type AppColorScheme = 'dark' | 'light';

export type ZhanekoColorTokens = {
  background: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textMuted: string;
  textMutedLight: string;
  grayOverlay: string;
  grayOverlayStrong: string;
  inputBorder: string;
  inputBorderError: string;
  dialogueBubble: string;
  buttonPrimaryBg: string;
  buttonPrimaryText: string;
  buttonSecondaryBg: string;
  income: string;
  expense: string;
  icon: string;
  segmentSelectedBg: string;
  segmentIdleBg: string;
  bottomSheetBg: string;
};

export type ZhanekoRgbTokens = {
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textMutedLight: string;
  grayOverlay: string;
  grayOverlayStrong: string;
  income: string;
  expense: string;
  white: string;
  black: string;
  gray: string;
  darkGray: string;
  lightBrown: string;
  brown: string;
  primaryAccent: string;
};

export type AppThemeDefinition = {
  id: AppThemeId;
  label: string;
  description: string;
  available: boolean;
  colorScheme: AppColorScheme;
  colors: ZhanekoColorTokens;
  rgb: ZhanekoRgbTokens;
};

const darkTheme: AppThemeDefinition = {
  id: 'dark',
  label: 'Тёмная',
  description: 'Чёрный фон с белым текстом',
  available: true,
  colorScheme: 'dark',
  colors: {
    background: '#000000',
    surface: '#141414',
    surfaceElevated: '#FFFFFF1A',
    border: '#FFFFFF05',
    text: '#FFFFFF',
    textMuted: '#FFFFFF4D',
    textMutedLight: '#FFFFFF99',
    grayOverlay: '#99999926',
    grayOverlayStrong: '#99999933',
    inputBorder: '#FFFFFF1A',
    inputBorderError: '#EF4444',
    dialogueBubble: '#141414',
    buttonPrimaryBg: '#FFFFFF',
    buttonPrimaryText: '#000000',
    buttonSecondaryBg: '#FFFFFF1A',
    income: '#22C55E',
    expense: '#EF4444',
    icon: '#FFFFFF',
    segmentSelectedBg: '#FFFFFF1A',
    segmentIdleBg: 'transparent',
    bottomSheetBg: '#141414',
  },
  rgb: {
    background: '0 0 0',
    surface: '20 20 20',
    surfaceElevated: '26 26 26',
    surfaceMuted: '31 31 31',
    border: '5 5 5',
    borderStrong: '26 26 26',
    text: '255 255 255',
    textMuted: '77 77 77',
    textMutedLight: '153 153 153',
    grayOverlay: '23 23 23',
    grayOverlayStrong: '31 31 31',
    income: '34 197 94',
    expense: '239 68 68',
    white: '255 255 255',
    black: '0 0 0',
    gray: '153 153 153',
    darkGray: '77 77 77',
    lightBrown: '255 255 255',
    brown: '0 0 0',
    primaryAccent: '255 255 255',
  },
};

const lightTheme: AppThemeDefinition = {
  id: 'light',
  label: 'Светлая',
  description: 'Светлый фон с серыми карточками',
  available: true,
  colorScheme: 'light',
  colors: {
    background: ZHANEKO_PALETTE.white,
    surface: ZHANEKO_PALETTE.gray,
    surfaceElevated: ZHANEKO_PALETTE.white,
    border: ZHANEKO_PALETTE.darkGray,
    text: ZHANEKO_PALETTE.brown,
    textMuted: ZHANEKO_PALETTE.darkGray,
    textMutedLight: ZHANEKO_PALETTE.darkGray,
    grayOverlay: '#D0D2CF80',
    grayOverlayStrong: '#575C5526',
    inputBorder: ZHANEKO_PALETTE.darkGray,
    inputBorderError: ZHANEKO_PALETTE.brown,
    dialogueBubble: ZHANEKO_PALETTE.gray,
    buttonPrimaryBg: ZHANEKO_PALETTE.brown,
    buttonPrimaryText: ZHANEKO_PALETTE.white,
    buttonSecondaryBg: ZHANEKO_PALETTE.gray,
    income: ZHANEKO_PALETTE.lightBrown,
    expense: ZHANEKO_PALETTE.brown,
    icon: ZHANEKO_PALETTE.brown,
    segmentSelectedBg: ZHANEKO_PALETTE.white,
    segmentIdleBg: 'transparent',
    bottomSheetBg: ZHANEKO_PALETTE.white,
  },
  rgb: {
    background: ZHANEKO_PALETTE_RGB.white,
    surface: ZHANEKO_PALETTE_RGB.gray,
    surfaceElevated: ZHANEKO_PALETTE_RGB.white,
    surfaceMuted: ZHANEKO_PALETTE_RGB.darkGray,
    border: ZHANEKO_PALETTE_RGB.darkGray,
    borderStrong: ZHANEKO_PALETTE_RGB.brown,
    text: ZHANEKO_PALETTE_RGB.brown,
    textMuted: ZHANEKO_PALETTE_RGB.darkGray,
    textMutedLight: ZHANEKO_PALETTE_RGB.darkGray,
    grayOverlay: ZHANEKO_PALETTE_RGB.gray,
    grayOverlayStrong: ZHANEKO_PALETTE_RGB.darkGray,
    income: ZHANEKO_PALETTE_RGB.lightBrown,
    expense: ZHANEKO_PALETTE_RGB.brown,
    white: ZHANEKO_PALETTE_RGB.white,
    black: ZHANEKO_PALETTE_RGB.brown,
    gray: ZHANEKO_PALETTE_RGB.gray,
    darkGray: ZHANEKO_PALETTE_RGB.darkGray,
    lightBrown: ZHANEKO_PALETTE_RGB.lightBrown,
    brown: ZHANEKO_PALETTE_RGB.brown,
    primaryAccent: ZHANEKO_PALETTE_RGB.brown,
  },
};

const customThemePlaceholder: AppThemeDefinition = {
  ...lightTheme,
  id: 'custom',
  label: 'Скоро',
  description: 'Дополнительный вариант палитры в разработке',
  available: false,
  colorScheme: 'light',
};

export const APP_THEMES: Record<AppThemeId, AppThemeDefinition> = {
  dark: darkTheme,
  light: lightTheme,
  custom: customThemePlaceholder,
};

export const APP_THEME_OPTIONS = [APP_THEMES.dark, APP_THEMES.light, APP_THEMES.custom];

export const DEFAULT_APP_THEME_ID: AppThemeId = 'dark';

export function isAvailableAppThemeId(value: string): value is AppThemeId {
  return value in APP_THEMES && APP_THEMES[value as AppThemeId].available;
}

export function resolveAppThemeId(value: string | null | undefined): AppThemeId {
  if (value && isAvailableAppThemeId(value)) {
    return value;
  }

  return DEFAULT_APP_THEME_ID;
}
