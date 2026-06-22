import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import {
  LAUNCH_SPLASH_BACKGROUND,
  LAUNCH_STATIC_DURATION_MS,
  LAUNCH_VIDEO_SOURCE,
} from '@/src/features/app-launch/app-launch.constants';

type AppLaunchScreenProps = {
  canSkip?: boolean;
  onNativeSplashHandoff: () => void;
  onPlaybackFinished: () => void;
  onSkip?: () => void;
};

function LaunchVideo({
  source,
  canSkip,
  onNativeSplashHandoff,
  onPlaybackFinished,
  onSkip,
}: {
  source: number;
  canSkip?: boolean;
  onNativeSplashHandoff: () => void;
  onPlaybackFinished: () => void;
  onSkip?: () => void;
}) {
  const player = useVideoPlayer(source, (nextPlayer) => {
    nextPlayer.loop = false;
    nextPlayer.muted = true;
    nextPlayer.play();
  });

  useEffect(() => {
    const playToEndSubscription = player.addListener('playToEnd', () => {
      onPlaybackFinished();
    });

    return () => {
      playToEndSubscription.remove();
    };
  }, [onPlaybackFinished, player]);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    // On web, setup() runs before <video> mounts, so the initial play() is a no-op.
    player.play();
  }, [player]);

  return (
    <Pressable
      style={styles.root}
      onLayout={onNativeSplashHandoff}
      disabled={!canSkip}
      onPress={canSkip ? onSkip : undefined}
    >
      <View style={styles.videoContainer}>
        <VideoView
          player={player}
          style={styles.video}
          contentFit="cover"
          nativeControls={false}
          playsInline
        />
      </View>
    </Pressable>
  );
}

function LaunchStaticSplash({
  onNativeSplashHandoff,
  onPlaybackFinished,
}: {
  onNativeSplashHandoff: () => void;
  onPlaybackFinished: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onPlaybackFinished, LAUNCH_STATIC_DURATION_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [onPlaybackFinished]);

  return <View style={styles.root} onLayout={onNativeSplashHandoff} />;
}

export function AppLaunchScreen({
  canSkip = false,
  onNativeSplashHandoff,
  onPlaybackFinished,
  onSkip,
}: AppLaunchScreenProps) {
  if (LAUNCH_VIDEO_SOURCE) {
    return (
      <LaunchVideo
        source={LAUNCH_VIDEO_SOURCE}
        canSkip={canSkip}
        onNativeSplashHandoff={onNativeSplashHandoff}
        onPlaybackFinished={onPlaybackFinished}
        onSkip={onSkip}
      />
    );
  }

  return (
    <LaunchStaticSplash
      onNativeSplashHandoff={onNativeSplashHandoff}
      onPlaybackFinished={onPlaybackFinished}
    />
  );
}

const webFillStyle =
  Platform.OS === 'web'
    ? ({
        width: '100%',
        height: '100%',
      } as const)
    : null;

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: LAUNCH_SPLASH_BACKGROUND,
    ...webFillStyle,
  },
  videoContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
    ...webFillStyle,
  },
  video: {
    ...StyleSheet.absoluteFillObject,
    ...(Platform.OS === 'web'
      ? ({
          width: '100%',
          height: '100%',
          display: 'block',
        } as const)
      : null),
  },
});
