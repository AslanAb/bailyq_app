import { ZHANEKO_DARK_PALETTE } from '@/src/theme/themes';

export const LAUNCH_SPLASH_BACKGROUND = ZHANEKO_DARK_PALETTE.bg;

export const LAUNCH_VIDEO_SOURCE = require('@/assets/videos/first_loading.mp4') as number;

/** Fallback when video source is unavailable (dev only). */
export const LAUNCH_STATIC_DURATION_MS = 2500;

export const LAUNCH_FADE_IN_MS = 400;
export const LAUNCH_FADE_OUT_MS = 500;
