import { StyleSheet } from 'react-native';

import { interFont } from '@/src/theme/typography';
import { ZhanekoColors } from '@/src/theme/colors';

export const DIALOGUE_FONT_SIZE = 13;
export const DIALOGUE_LINE_HEIGHT = 18;

export const DIALOGUE_TEXT_CLASS =
  'leading-[18px] text-typography-900 font-inter !text-[13px]';

export const DIALOGUE_CURSOR_CLASS = 'text-typography-500';

export function getDialogueTextStyle() {
  return {
    color: ZhanekoColors.text,
    fontFamily: interFont('400'),
    fontSize: DIALOGUE_FONT_SIZE,
    fontWeight: '400' as const,
    lineHeight: DIALOGUE_LINE_HEIGHT,
  };
}

export function getFitContentDialogueTextStyle() {
  return getDialogueTextStyle();
}

/** Одна реплика в пузыре — без отдельных блоков на каждую строку AI. */
export function normalizeDialogueText(text: string) {
  return text.replace(/\s*\n+\s*/g, ' ').trim();
}

export function getDialogueCursorStyle() {
  return {
    color: ZhanekoColors.textMutedLight,
  };
}

export const dialogueTextStyles = StyleSheet.create({
  text: {
    fontFamily: interFont('400'),
    fontSize: DIALOGUE_FONT_SIZE,
    fontWeight: '400',
    lineHeight: DIALOGUE_LINE_HEIGHT,
    maxWidth: '100%',
    flexShrink: 1,
  },
});