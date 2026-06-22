import { Platform, Text, TextInput, type TextStyle } from 'react-native';

export const AppFonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export type AppFontWeight = '400' | '500' | '600' | '700';

export function interFont(weight: AppFontWeight = '400') {
  switch (weight) {
    case '700':
      return AppFonts.bold;
    case '600':
      return AppFonts.semiBold;
    case '500':
      return AppFonts.medium;
    default:
      return AppFonts.regular;
  }
}

export function setupDefaultAppFonts() {
  if (Platform.OS === 'web') {
    return;
  }

  const textComponent = Text as typeof Text & { defaultProps?: { style?: TextStyle } };
  textComponent.defaultProps = textComponent.defaultProps ?? {};
  textComponent.defaultProps.style = { fontFamily: AppFonts.regular };

  const textInputComponent = TextInput as typeof TextInput & { defaultProps?: { style?: TextStyle } };
  textInputComponent.defaultProps = textInputComponent.defaultProps ?? {};
  textInputComponent.defaultProps.style = { fontFamily: AppFonts.regular };
}
