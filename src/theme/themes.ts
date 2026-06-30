/** Базовая палитра Zhaneko (светлая тема / бренд). */
export const ZHANEKO_PALETTE = {
  white: '#FAFAFA',
  gray: '#D0D2CF',
  darkGray: '#575C55',
  lightBrown: '#86612F',
  brown: '#52311B',
} as const;

/** Тёмная палитра Zhaneko. */
export const ZHANEKO_DARK_PALETTE = {
  bg: '#080B10',
  bgSoft: '#0B0F14',
  surface: '#111820',
  surfaceElevated: '#161E28',
  surfaceModal: '#1C2632',
  border: '#2A3442',
  divider: '#222A35',
  textPrimary: '#F5F7FA',
  textSecondary: '#B6C0CC',
  textMuted: '#7E8997',
  textDisabled: '#4E5866',
  mint: '#4EEA8A',
  mintDark: '#123D2A',
  violet: '#A978FF',
  violetDark: '#251A3A',
  violetSoft: '#7C5CFF',
  success: '#38D66B',
  successBg: '#0F2A1A',
  danger: '#FF5C7A',
  dangerBg: '#32161E',
  warning: '#FFB84D',
  warningBg: '#332414',
  info: '#5DA7FF',
  cyan: '#45D5D0',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const ZHANEKO_CHART_PALETTE = {
  purple: '#A978FF',
  green: '#4EEA8A',
  orange: '#FFB84D',
  blue: '#5DA7FF',
  pink: '#FF5C7A',
  cyan: '#45D5D0',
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

const dark = ZHANEKO_DARK_PALETTE;

const darkTheme: AppThemeDefinition = {
  id: 'dark',
  label: 'Тёмная',
  description: 'Глубокий тёмный фон с mint-акцентом',
  available: true,
  colorScheme: 'dark',
  colors: {
    background: dark.bg,
    surface: dark.surface,
    surfaceElevated: dark.surfaceElevated,
    border: dark.border,
    text: dark.textPrimary,
    textMuted: dark.textMuted,
    textMutedLight: dark.textSecondary,
    grayOverlay: `${dark.divider}66`,
    grayOverlayStrong: dark.surfaceElevated,
    inputBackground: dark.bgSoft,
    inputBorder: dark.border,
    inputBorderError: dark.danger,
    inputLabel: dark.textMuted,
    inputPlaceholder: dark.textDisabled,
    dialogueBubble: dark.surface,
    buttonPrimaryBg: dark.mint,
    buttonPrimaryText: dark.bg,
    buttonSecondaryBg: 'transparent',
    card: dark.surfaceElevated,
    income: dark.mint,
    expense: dark.danger,
    icon: dark.textPrimary,
    segmentSelectedBg: dark.surfaceElevated,
    segmentIdleBg: 'transparent',
    bottomSheetBg: dark.surfaceModal,
    tabBarActive: dark.mint,
    tabBarInactive: dark.textDisabled,
    modalOverlay: 'rgba(0, 0, 0, 0.6)',
  },
  rgb: {
    background: '8 11 16',
    surface: '17 24 32',
    surfaceElevated: '22 30 40',
    surfaceMuted: '28 38 50',
    border: '42 52 66',
    borderStrong: '42 52 66',
    text: '245 247 250',
    textMuted: '126 137 151',
    textMutedLight: '182 192 204',
    grayOverlay: '34 42 53',
    grayOverlayStrong: '22 30 40',
    card: '22 30 40',
    income: '78 234 138',
    expense: '255 92 122',
    white: '255 255 255',
    black: '0 0 0',
    gray: '34 42 53',
    darkGray: '78 88 102',
    lightBrown: '169 120 255',
    brown: '8 11 16',
    primaryAccent: '78 234 138',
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
