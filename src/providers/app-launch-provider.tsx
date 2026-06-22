import * as SplashScreen from 'expo-splash-screen';
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppLaunchScreen } from '@/src/components/app-launch-screen';
import {
  LAUNCH_FADE_IN_MS,
  LAUNCH_FADE_OUT_MS,
  LAUNCH_SPLASH_BACKGROUND,
} from '@/src/features/app-launch/app-launch.constants';
import { useSession } from '@/src/providers/session-provider';

type AppLaunchContextValue = {
  isLaunchVisible: boolean;
};

const AppLaunchContext = createContext<AppLaunchContextValue | undefined>(undefined);

type LaunchGlobal = typeof globalThis & {
  __bailyqLaunchCompleted?: boolean;
};

const launchGlobal = globalThis as LaunchGlobal;

function hasCompletedLaunchThisSession() {
  return launchGlobal.__bailyqLaunchCompleted === true;
}

function markLaunchCompletedThisSession() {
  launchGlobal.__bailyqLaunchCompleted = true;
}

SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash may already be hidden on web or during fast refresh.
});

export function AppLaunchProvider({ children }: PropsWithChildren) {
  const { isLoading } = useSession();
  const launchSkipped = hasCompletedLaunchThisSession();
  const [isLaunchVisible, setIsLaunchVisible] = useState(!launchSkipped);
  const [isOverlayMounted, setIsOverlayMounted] = useState(!launchSkipped);
  const [isPlaybackFinished, setIsPlaybackFinished] = useState(false);
  const [hasHiddenNativeSplash, setHasHiddenNativeSplash] = useState(false);
  const isDismissingRef = useRef(false);
  const overlayOpacity = useSharedValue(
    launchSkipped ? 0 : Platform.OS === 'web' ? 1 : 0
  );

  const unmountOverlay = useCallback(() => {
    setIsOverlayMounted(false);
  }, []);

  const dismissLaunch = useCallback(() => {
    if (isDismissingRef.current) {
      return;
    }

    isDismissingRef.current = true;
    markLaunchCompletedThisSession();
    setIsLaunchVisible(false);

    if (Platform.OS === 'web') {
      overlayOpacity.value = 0;
      unmountOverlay();
      return;
    }

    overlayOpacity.value = withTiming(
      0,
      {
        duration: LAUNCH_FADE_OUT_MS,
        easing: Easing.in(Easing.cubic),
      },
      (finished) => {
        if (finished) {
          runOnJS(unmountOverlay)();
        }
      }
    );
  }, [overlayOpacity, unmountOverlay]);

  const handleNativeSplashHandoff = useCallback(() => {
    if (hasHiddenNativeSplash) {
      return;
    }

    setHasHiddenNativeSplash(true);
    void SplashScreen.hideAsync();
  }, [hasHiddenNativeSplash]);

  const handlePlaybackFinished = useCallback(() => {
    setIsPlaybackFinished(true);
  }, []);

  useEffect(() => {
    if (!isOverlayMounted || launchSkipped || Platform.OS === 'web') {
      return;
    }

    overlayOpacity.value = withTiming(1, {
      duration: LAUNCH_FADE_IN_MS,
      easing: Easing.out(Easing.cubic),
    });
  }, [isOverlayMounted, launchSkipped, overlayOpacity]);

  useEffect(() => {
    if (!isOverlayMounted || !isPlaybackFinished || isLoading || isDismissingRef.current) {
      return;
    }

    dismissLaunch();
  }, [dismissLaunch, isLoading, isOverlayMounted, isPlaybackFinished]);

  const overlayAnimatedStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const value = useMemo(
    () => ({
      isLaunchVisible,
    }),
    [isLaunchVisible]
  );

  return (
    <AppLaunchContext.Provider value={value}>
      <View style={styles.container}>
        <View style={styles.content}>{children}</View>
        {isOverlayMounted ? (
          <Animated.View
            style={[
              styles.overlay,
              overlayAnimatedStyle,
              { pointerEvents: isLaunchVisible ? 'auto' : 'none' },
            ]}
          >
            <AppLaunchScreen
              canSkip={!isLoading}
              onNativeSplashHandoff={handleNativeSplashHandoff}
              onPlaybackFinished={handlePlaybackFinished}
              onSkip={dismissLaunch}
            />
          </Animated.View>
        ) : null}
      </View>
    </AppLaunchContext.Provider>
  );
}

export function useAppLaunch() {
  const context = useContext(AppLaunchContext);

  if (!context) {
    throw new Error('useAppLaunch must be used within AppLaunchProvider');
  }

  return context;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
    minHeight: 0,
    ...(Platform.OS === 'web'
      ? {
          width: '100%',
          minHeight: '100dvh',
        }
      : null),
  },
  content: {
    flex: 1,
    minHeight: 0,
    ...(Platform.OS === 'web'
      ? {
          width: '100%',
        }
      : null),
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: LAUNCH_SPLASH_BACKGROUND,
    zIndex: 9999,
    ...(Platform.OS === 'web'
      ? {
          width: '100%',
          height: '100%',
        }
      : null),
  },
});
