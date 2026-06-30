import {
  APP_THEMES,
  DEFAULT_APP_THEME_ID,
  type AppThemeId,
  type ZhanekoColorTokens,
  type ZhanekoRgbTokens,
} from '@/src/theme/themes';

export {
  ZHANEKO_CHART_PALETTE,
  ZHANEKO_DARK_PALETTE,
  ZHANEKO_PALETTE,
  ZHANEKO_PALETTE_RGB,
} from '@/src/theme/themes';

let activeThemeId: AppThemeId = DEFAULT_APP_THEME_ID;

function getActiveThemeColors(): ZhanekoColorTokens {
  return APP_THEMES[activeThemeId].colors;
}

function getActiveThemeRgb(): ZhanekoRgbTokens {
  return APP_THEMES[activeThemeId].rgb;
}

export function setActiveAppTheme(themeId: AppThemeId) {
  activeThemeId = themeId;
}

export function getActiveAppThemeId() {
  return activeThemeId;
}

/** Dynamic theme tokens — read at render time after theme changes. */
export const ZhanekoColors = new Proxy({} as ZhanekoColorTokens, {
  get(_target, property) {
    return getActiveThemeColors()[property as keyof ZhanekoColorTokens];
  },
});

/** Dynamic RGB tokens for NativeWind CSS variables. */
export const ZhanekoRgb = new Proxy({} as ZhanekoRgbTokens, {
  get(_target, property) {
    return getActiveThemeRgb()[property as keyof ZhanekoRgbTokens];
  },
});
