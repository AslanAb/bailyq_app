import { Platform } from 'react-native';
import { BaseToast, type ToastConfig } from 'react-native-toast-message';

import { ZhanekoColors } from '@/src/theme/colors';

export function getAppToastConfig(): ToastConfig {
  const toastBaseStyle = {
    backgroundColor: ZhanekoColors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ZhanekoColors.inputBorder,
    borderLeftWidth: 4,
    height: 72,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 6px 12px rgba(0, 0, 0, 0.35)',
        }
      : {
          shadowColor: ZhanekoColors.background,
          shadowOpacity: 0.35,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        }),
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

  return {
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
}

/** @deprecated Use getAppToastConfig() so toast styles follow the active theme. */
export const appToastConfig = getAppToastConfig();
