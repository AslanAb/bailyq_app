import {
  DEFAULT_APP_ACCENT_ID,
  DEFAULT_APP_THEME_ID,
  resolveThemeColors,
  resolveThemeRgb,
  type AppAccentId,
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
let activeAccentId: AppAccentId = DEFAULT_APP_ACCENT_ID;

function getActiveThemeColors(): ZhanekoColorTokens {
  return resolveThemeColors(activeThemeId, activeAccentId);
}

function getActiveThemeRgb(): ZhanekoRgbTokens {
  return resolveThemeRgb(activeThemeId, activeAccentId);
}

export function setActiveAppTheme(themeId: AppThemeId) {
  activeThemeId = themeId;
}

export function getActiveAppThemeId() {
  return activeThemeId;
}

export function setActiveAppAccent(accentId: AppAccentId) {
  activeAccentId = accentId;
}

export function getActiveAppAccentId() {
  return activeAccentId;
}

/** Dynamic theme tokens — read at render time after theme/accent changes. */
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
