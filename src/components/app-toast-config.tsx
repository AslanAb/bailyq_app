import { BaseToast, type ToastConfig } from 'react-native-toast-message';

import { ZhanekoColors } from '@/src/theme/colors';

const toastBaseStyle = {
  backgroundColor: ZhanekoColors.surface,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: ZhanekoColors.inputBorder,
  borderLeftWidth: 4,
  height: 72,
  shadowColor: '#000000',
  shadowOpacity: 0.35,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 6 },
  elevation: 8,
};

const toastText1Style = {
  color: ZhanekoColors.text,
  fontSize: 14,
  fontWeight: '600' as const,
};

const toastText2Style = {
  color: ZhanekoColors.textMutedLight,
  fontSize: 13,
};

const toastContentStyle = {
  paddingHorizontal: 16,
};

export const appToastConfig: ToastConfig = {
  success: (props) => (
    <BaseToast
      {...props}
      style={{
        ...toastBaseStyle,
        borderLeftColor: ZhanekoColors.income,
      }}
      contentContainerStyle={toastContentStyle}
      text1Style={toastText1Style}
      text2Style={toastText2Style}
      text1NumberOfLines={2}
      text2NumberOfLines={3}
    />
  ),
  error: (props) => (
    <BaseToast
      {...props}
      style={{
        ...toastBaseStyle,
        borderLeftColor: ZhanekoColors.inputBorderError,
      }}
      contentContainerStyle={toastContentStyle}
      text1Style={toastText1Style}
      text2Style={toastText2Style}
      text1NumberOfLines={2}
      text2NumberOfLines={3}
    />
  ),
  info: (props) => (
    <BaseToast
      {...props}
      style={{
        ...toastBaseStyle,
        borderLeftColor: '#60A5FA',
      }}
      contentContainerStyle={toastContentStyle}
      text1Style={toastText1Style}
      text2Style={toastText2Style}
      text1NumberOfLines={2}
      text2NumberOfLines={3}
    />
  ),
};
