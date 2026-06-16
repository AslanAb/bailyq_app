import { type ReactNode } from 'react';
import {
  KeyboardAvoidingView as RNKeyboardAvoidingView,
  Platform,
  ScrollView,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardAvoidingView,
  KeyboardStickyView,
  type KeyboardAwareScrollViewProps,
} from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const KEYBOARD_BOTTOM_OFFSET = Platform.select({
  ios: 20,
  android: 24,
  default: 0,
});

export type KeyboardAwareScreenProps = KeyboardAwareScrollViewProps & {
  centerContent?: boolean;
};

export function KeyboardAwareScreen({
  centerContent = false,
  contentContainerStyle,
  style,
  bottomOffset = KEYBOARD_BOTTOM_OFFSET,
  extraKeyboardSpace = 20,
  keyboardShouldPersistTaps = 'handled',
  ...props
}: KeyboardAwareScreenProps) {
  if (Platform.OS === 'web') {
    return (
      <ScrollView
        style={[{ flex: 1 }, style]}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        contentContainerStyle={[
          centerContent ? { flexGrow: 1, justifyContent: 'center' as const } : undefined,
          contentContainerStyle,
        ]}
        {...(props as ScrollViewProps)}
      />
    );
  }

  return (
    <KeyboardAwareScrollView
      style={[{ flex: 1 }, style]}
      bottomOffset={bottomOffset}
      extraKeyboardSpace={extraKeyboardSpace}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      contentContainerStyle={[
        centerContent ? { flexGrow: 1, justifyContent: 'center' as const } : undefined,
        contentContainerStyle,
      ]}
      {...props}
    />
  );
}

type KeyboardAvoidingContainerProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function KeyboardAvoidingContainer({ children, style }: KeyboardAvoidingContainerProps) {
  if (Platform.OS === 'web') {
    return <RNKeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, style]}>{children}</RNKeyboardAvoidingView>;
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}

type KeyboardStickyFooterProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function KeyboardStickyFooter({ children, style }: KeyboardStickyFooterProps) {
  const insets = useSafeAreaInsets();

  if (Platform.OS === 'web') {
    return <>{children}</>;
  }

  return (
    <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom > 0 ? 0 : 8 }} style={style}>
      {children}
    </KeyboardStickyView>
  );
}
