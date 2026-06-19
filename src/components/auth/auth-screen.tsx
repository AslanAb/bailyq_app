import { type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KeyboardAwareScreen } from '@/src/components/keyboard-aware-screen';
import { AuthBackButton } from '@/src/components/auth/auth-back-button';
import { ZhanekoColors } from '@/src/theme/colors';

type AuthScreenProps = {
  children: ReactNode;
  footer?: ReactNode;
  scrollable?: boolean;
  centerContent?: boolean;
  onBack?: () => void;
};

export function AuthScreen({
  children,
  footer,
  scrollable = false,
  centerContent = false,
  onBack,
}: AuthScreenProps) {
  const insets = useSafeAreaInsets();
  const horizontalPadding = 24;
  const footerGap = 12;
  const footerBottomPadding = Math.max(insets.bottom + 8, 16);

  const content = scrollable ? (
    <KeyboardAwareScreen
      centerContent={centerContent}
      style={{ flex: 1, backgroundColor: ZhanekoColors.background }}
      contentContainerStyle={{
        flexGrow: 1,
        paddingHorizontal: horizontalPadding,
        paddingTop: centerContent ? 0 : 24,
        backgroundColor: ZhanekoColors.background,
      }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </KeyboardAwareScreen>
  ) : (
    <View
      style={{
        flex: 1,
        paddingHorizontal: horizontalPadding,
        paddingTop: 24,
        backgroundColor: ZhanekoColors.background,
      }}
    >
      {children}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: ZhanekoColors.background }}>
      <View
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          backgroundColor: ZhanekoColors.background,
        }}
      >
        {onBack ? (
          <View style={{ paddingHorizontal: horizontalPadding, paddingBottom: 8 }}>
            <AuthBackButton onPress={onBack} />
          </View>
        ) : null}

        <View style={{ flex: 1 }}>{content}</View>

        {footer ? (
          <View
            style={{
              paddingHorizontal: horizontalPadding,
              paddingTop: footerGap,
              paddingBottom: footerBottomPadding,
              gap: footerGap,
            }}
          >
            {footer}
          </View>
        ) : (
          <View style={{ height: footerBottomPadding }} />
        )}
      </View>
    </View>
  );
}
