import { forwardRef, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type View,
  type ViewStyle,
} from 'react-native';
import { cssInterop } from 'nativewind';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

if (Platform.OS === 'web') {
  cssInterop(AnimatedPressable, { className: 'style' });
}

const PRESS_SPRING = {
  damping: 18,
  stiffness: 420,
  mass: 0.35,
};

type PressableScaleProps = PressableProps & {
  children: ReactNode;
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
};

export const PressableScale = forwardRef<View, PressableScaleProps>(function PressableScale(
  { children, disabled, scaleTo = 0.97, style, onPress, onPressIn, onPressOut, ...props },
  ref
) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      ref={ref}
      disabled={disabled}
      style={[style, animatedStyle]}
      onPress={(event) => {
        if (disabled) {
          return;
        }

        onPress?.(event);
      }}
      onPressIn={(event) => {
        if (!disabled) {
          scale.value = withSpring(scaleTo, PRESS_SPRING);
        }

        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!disabled) {
          scale.value = withSpring(1, PRESS_SPRING);
        }

        onPressOut?.(event);
      }}
      {...props}
    >
      {children}
    </AnimatedPressable>
  );
});
