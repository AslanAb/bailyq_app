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
  inputBackground: string;
  inputBorder: string;
  inputBorderError: string;
  inputLabel: string;
  inputPlaceholder: string;
  dialogueBubble: string;
  buttonPrimaryBg: string;
  buttonPrimaryText: string;
  buttonSecondaryBg: string;
  card: string;
  income: string;
  expense: string;
  icon: string;
  segmentSelectedBg: string;
  segmentIdleBg: string;
  bottomSheetBg: string;
  tabBarActive: string;
  tabBarInactive: string;
  modalOverlay: string;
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
  card: string;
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
    background: '#0A0A0C',
    surface: '#141414',
    surfaceElevated: '#FFFFFF1A',
    border: '#FFFFFF05',
    text: '#FFFFFF',
    textMuted: '#FFFFFF4D',
    textMutedLight: '#FFFFFF99',
    grayOverlay: '#99999926',
    grayOverlayStrong: '#99999933',
    inputBackground: '#18181C',
    inputBorder: '#2C2C32',
    inputBorderError: '#FF5C5C',
    inputLabel: '#8E8E93',
    inputPlaceholder: '#8E8E93',
    dialogueBubble: '#141414',
    buttonPrimaryBg: '#1EDF7A',
    buttonPrimaryText: '#0A0A0C',
    buttonSecondaryBg: 'transparent',
    card: '#232328',
    income: '#1EDF7A',
    expense: '#FF5C5C',
    icon: '#FFFFFF',
    segmentSelectedBg: '#FFFFFF1A',
    segmentIdleBg: 'transparent',
    bottomSheetBg: '#141414',
    tabBarActive: '#1EDF7A',
    tabBarInactive: '#4B4B52',
    modalOverlay: 'rgba(0, 0, 0, 0.5)',
  },
  rgb: {
    background: '10 10 12',
    surface: '20 20 20',
    surfaceElevated: '26 26 26',
    surfaceMuted: '31 31 31',
    border: '5 5 5',
    borderStrong: '44 44 50',
    text: '255 255 255',
    textMuted: '77 77 77',
    textMutedLight: '153 153 153',
    grayOverlay: '23 23 23',
    grayOverlayStrong: '31 31 31',
    card: '35 35 40',
    income: '30 223 122',
    expense: '255 92 92',
    white: '255 255 255',
    black: '10 10 12',
    gray: '153 153 153',
    darkGray: '77 77 77',
    lightBrown: '255 255 255',
    brown: '10 10 12',
    primaryAccent: '30 223 122',
  },
};

const lightTheme: AppThemeDefinition = {
  id: 'light',
  label: 'Светлая',
  description: 'Светлый фон #F2F2F7 с белыми карточками',
  available: true,
  colorScheme: 'light',
  colors: {
    background: '#F2F2F7',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    border: '#E5E5EA',
    text: '#0A0A0C',
    textMuted: '#636366',
    textMutedLight: '#A1A1AA',
    grayOverlay: '#00000014',
    grayOverlayStrong: '#0000001F',
    inputBackground: '#FFFFFF',
    inputBorder: '#E5E5EA',
    inputBorderError: '#EF4444',
    inputLabel: '#636366',
    inputPlaceholder: '#E5E5EA',
    dialogueBubble: '#FFFFFF',
    buttonPrimaryBg: '#17B85E',
    buttonPrimaryText: '#0A0A0C',
    buttonSecondaryBg: 'transparent',
    card: '#FFFFFF',
    income: '#17B85E',
    expense: '#EF4444',
    icon: '#0A0A0C',
    segmentSelectedBg: '#FFFFFF',
    segmentIdleBg: 'transparent',
    bottomSheetBg: '#FFFFFF',
    tabBarActive: '#17B85E',
    tabBarInactive: '#A1A1AA',
    modalOverlay: 'rgba(10, 10, 12, 0.4)',
  },
  rgb: {
    background: '242 242 247',
    surface: '255 255 255',
    surfaceElevated: '255 255 255',
    surfaceMuted: '229 229 234',
    border: '229 229 234',
    borderStrong: '199 199 204',
    text: '10 10 12',
    textMuted: '99 99 102',
    textMutedLight: '161 161 170',
    grayOverlay: '0 0 0',
    grayOverlayStrong: '0 0 0',
    card: '255 255 255',
    income: '23 184 94',
    expense: '239 68 68',
    white: '255 255 255',
    black: '10 10 12',
    gray: '229 229 234',
    darkGray: '99 99 102',
    lightBrown: '23 184 94',
    brown: '10 10 12',
    primaryAccent: '23 184 94',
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
