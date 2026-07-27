/** Базовая палитра Zhaneko (светлая тема / бренд, sage). */
export const ZHANEKO_PALETTE = {
  white: '#F6FAF3',
  gray: '#E0E7DC',
  darkGray: '#52655A',
  lightBrown: '#1F9057',
  brown: '#16261D',
} as const;

/** Тёмная палитра Zhaneko (pine — глубокий тёмно-зелёный). */
export const ZHANEKO_DARK_PALETTE = {
  bg: '#0E1A14',
  bgSoft: '#0A140F',
  surface: '#16261D',
  surfaceElevated: '#1E3227',
  surfaceModal: '#24402F',
  border: '#294436',
  divider: '#20362A',
  textPrimary: '#E9F0E8',
  textSecondary: '#92A69B',
  textMuted: '#6E8076',
  textDisabled: '#4A5850',
  mint: '#5FD98A',
  mintDark: '#123D2A',
  violet: '#A978FF',
  violetDark: '#251A3A',
  violetSoft: '#7C5CFF',
  success: '#5FD98A',
  successBg: '#0F2A1A',
  danger: '#F07E68',
  dangerBg: '#32161E',
  warning: '#F0C24E',
  warningBg: '#332414',
  info: '#6FB6E8',
  cyan: '#45D5D0',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const ZHANEKO_CHART_PALETTE = {
  purple: '#A78BFA',
  green: '#5FD98A',
  orange: '#FB923C',
  blue: '#6FB6E8',
  pink: '#F07E68',
  cyan: '#45D5D0',
} as const;

export const ZHANEKO_PALETTE_RGB = {
  white: '246 250 243',
  gray: '224 231 220',
  darkGray: '82 101 90',
  lightBrown: '31 144 87',
  brown: '22 38 29',
} as const;

export type AppThemeId = 'dark' | 'light' | 'custom';

export type AppColorScheme = 'dark' | 'light';

/**
 * Косметический акцент приложения. Меняет только «хром» (кнопки, активный таб,
 * фокус, бренд). Семантика денег (доход/расход/статусы) от акцента НЕ зависит.
 */
export type AppAccentId = 'green' | 'graphite' | 'orange' | 'blue' | 'purple';

export type AccentToken = {
  /** Основной цвет акцента (фон кнопки, активный таб). */
  solid: string;
  /** Прижатое состояние. */
  press: string;
  /** Цвет текста/иконки поверх solid. */
  onSolid: string;
  /** RGB-строка для NativeWind CSS-переменных. */
  rgb: string;
};

/** Акценты по (акцент × схема): яркие на тёмной, глубокие на светлой. */
export const ACCENT_TOKENS: Record<AppAccentId, Record<AppColorScheme, AccentToken>> = {
  green: {
    dark: { solid: '#5FD98A', press: '#4BC178', onSolid: '#04140A', rgb: '95 217 138' },
    light: { solid: '#1A5339', press: '#123F2B', onSolid: '#F2FBF4', rgb: '26 83 57' },
  },
  graphite: {
    dark: { solid: '#D6DAE0', press: '#C2C7CF', onSolid: '#0C0E12', rgb: '214 218 224' },
    light: { solid: '#242A33', press: '#161B22', onSolid: '#FFFFFF', rgb: '36 42 51' },
  },
  orange: {
    dark: { solid: '#FB923C', press: '#F27D1E', onSolid: '#1A0C02', rgb: '251 146 60' },
    light: { solid: '#E2590C', press: '#C44A06', onSolid: '#FFFFFF', rgb: '226 89 12' },
  },
  blue: {
    dark: { solid: '#5FA8F5', press: '#4593EA', onSolid: '#04121F', rgb: '95 168 245' },
    light: { solid: '#2563EB', press: '#1D51C4', onSolid: '#FFFFFF', rgb: '37 99 235' },
  },
  purple: {
    dark: { solid: '#A78BFA', press: '#9575F4', onSolid: '#10061F', rgb: '167 139 250' },
    light: { solid: '#7C3AED', press: '#6A2FD0', onSolid: '#FFFFFF', rgb: '124 58 237' },
  },
};

export type AppAccentDefinition = {
  id: AppAccentId;
  label: string;
  /** Цвет-образец для точки выбора (нейтральный между тёмной/светлой). */
  swatch: string;
};

export const APP_ACCENT_OPTIONS: AppAccentDefinition[] = [
  { id: 'green', label: 'Зелёный', swatch: '#33B06E' },
  { id: 'graphite', label: 'Графит', swatch: '#8B93A0' },
  { id: 'orange', label: 'Оранжевый', swatch: '#FB923C' },
  { id: 'blue', label: 'Синий', swatch: '#4593EA' },
  { id: 'purple', label: 'Фиолетовый', swatch: '#9575F4' },
];

export const DEFAULT_APP_ACCENT_ID: AppAccentId = 'green';

export function isAppAccentId(value: string | null | undefined): value is AppAccentId {
  return !!value && value in ACCENT_TOKENS;
}

export function resolveAppAccentId(value: string | null | undefined): AppAccentId {
  return isAppAccentId(value) ? value : DEFAULT_APP_ACCENT_ID;
}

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
  warning: string;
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
const greenDark = ACCENT_TOKENS.green.dark;
const greenLight = ACCENT_TOKENS.green.light;

const darkTheme: AppThemeDefinition = {
  id: 'dark',
  label: 'Тёмная',
  description: 'Глубокий тёмно-зелёный фон (pine)',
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
    // accent-driven (green by default; overridden by active accent):
    buttonPrimaryBg: greenDark.solid,
    buttonPrimaryText: greenDark.onSolid,
    buttonSecondaryBg: 'transparent',
    card: dark.surfaceElevated,
    // semantic (fixed regardless of accent):
    income: dark.success,
    expense: dark.danger,
    warning: dark.warning,
    icon: dark.textPrimary,
    segmentSelectedBg: dark.surfaceElevated,
    segmentIdleBg: 'transparent',
    bottomSheetBg: dark.surfaceModal,
    tabBarActive: greenDark.solid,
    tabBarInactive: dark.textDisabled,
    modalOverlay: 'rgba(0, 0, 0, 0.6)',
  },
  rgb: {
    background: '14 26 20',
    surface: '22 38 29',
    surfaceElevated: '30 50 39',
    surfaceMuted: '36 64 47',
    border: '41 68 54',
    borderStrong: '41 68 54',
    text: '233 240 232',
    textMuted: '110 128 118',
    textMutedLight: '146 166 155',
    grayOverlay: '32 54 42',
    grayOverlayStrong: '30 50 39',
    card: '30 50 39',
    income: '95 217 138',
    expense: '240 126 104',
    white: '255 255 255',
    black: '0 0 0',
    gray: '32 54 42',
    darkGray: '74 88 80',
    lightBrown: '167 139 250',
    brown: '14 26 20',
    primaryAccent: greenDark.rgb,
  },
};

const lightTheme: AppThemeDefinition = {
  id: 'light',
  label: 'Светлая',
  description: 'Тёплый sage-фон со светлыми карточками',
  available: true,
  colorScheme: 'light',
  colors: {
    background: '#EAF0E7',
    surface: '#F6FAF3',
    surfaceElevated: '#FFFFFF',
    border: '#D3DFCC',
    text: '#16261D',
    textMuted: '#52655A',
    textMutedLight: '#84937F',
    grayOverlay: '#0000000F',
    grayOverlayStrong: '#0000001A',
    inputBackground: '#F6FAF3',
    inputBorder: '#D3DFCC',
    inputBorderError: '#D9573F',
    inputLabel: '#52655A',
    inputPlaceholder: '#A7B3A0',
    dialogueBubble: '#FFFFFF',
    // accent-driven (green by default; overridden by active accent):
    buttonPrimaryBg: greenLight.solid,
    buttonPrimaryText: greenLight.onSolid,
    buttonSecondaryBg: 'transparent',
    card: '#FFFFFF',
    // semantic (fixed regardless of accent):
    income: '#1F9057',
    expense: '#D9573F',
    warning: '#B07812',
    icon: '#16261D',
    segmentSelectedBg: '#FFFFFF',
    segmentIdleBg: 'transparent',
    bottomSheetBg: '#FFFFFF',
    tabBarActive: greenLight.solid,
    tabBarInactive: '#84937F',
    modalOverlay: 'rgba(22, 38, 29, 0.4)',
  },
  rgb: {
    background: '234 240 231',
    surface: '246 250 243',
    surfaceElevated: '255 255 255',
    surfaceMuted: '224 231 220',
    border: '211 223 204',
    borderStrong: '190 205 182',
    text: '22 38 29',
    textMuted: '82 101 90',
    textMutedLight: '132 147 127',
    grayOverlay: '0 0 0',
    grayOverlayStrong: '0 0 0',
    card: '255 255 255',
    income: '31 144 87',
    expense: '217 87 63',
    white: '255 255 255',
    black: '22 38 29',
    gray: '224 231 220',
    darkGray: '82 101 90',
    lightBrown: '31 144 87',
    brown: '22 38 29',
    primaryAccent: greenLight.rgb,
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

/** Только выбираемые пользователем режимы (без служебного placeholder). */
export const APP_THEME_OPTIONS = [APP_THEMES.dark, APP_THEMES.light];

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

/**
 * Итоговые цвета темы с наложенным акцентом. Акцент меняет только кнопку/таб;
 * income/expense и нейтрали берутся из базовой темы.
 */
export function resolveThemeColors(
  themeId: AppThemeId,
  accentId: AppAccentId
): ZhanekoColorTokens {
  const base = APP_THEMES[themeId];
  const accent = ACCENT_TOKENS[accentId][base.colorScheme];

  return {
    ...base.colors,
    buttonPrimaryBg: accent.solid,
    buttonPrimaryText: accent.onSolid,
    tabBarActive: accent.solid,
  };
}

export function resolveThemeRgb(
  themeId: AppThemeId,
  accentId: AppAccentId
): ZhanekoRgbTokens {
  const base = APP_THEMES[themeId];
  const accent = ACCENT_TOKENS[accentId][base.colorScheme];

  return {
    ...base.rgb,
    primaryAccent: accent.rgb,
  };
}
