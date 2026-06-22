import type { ZhanekoColorTokens } from '@/src/theme/themes';

export const AUTH_FIELD_LABEL_LAYOUT_CLASS =
  'font-inter text-[13px] leading-[18px] font-normal';

export const AUTH_FIELD_INPUT_LAYOUT_CLASS =
  'h-[52px] rounded-2xl web:data-[focus=true]:!ring-0 web:data-[focus=true]:!ring-transparent';

export const AUTH_FIELD_INPUT_TEXT_LAYOUT_CLASS =
  'px-4 font-inter !text-[16px] leading-[22px] font-normal bg-transparent web:outline-none';

export function getAuthFieldColors(colors: ZhanekoColorTokens) {
  return {
    background: colors.inputBackground,
    border: colors.inputBorder,
    label: colors.inputLabel,
    placeholder: colors.inputPlaceholder,
    text: colors.text,
  };
}
