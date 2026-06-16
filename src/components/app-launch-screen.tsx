import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  LAUNCH_SPLASH_BACKGROUND,
  LAUNCH_STATIC_DURATION_MS,
  LAUNCH_VIDEO_SOURCE,
} from '@/src/features/app-launch/app-launch.constants';

type AppLaunchScreenProps = {
  onNativeSplashHandoff: () => void;
  onPlaybackFinished: () => void;
};

function LaunchVideo({
  source,
  onNativeSplashHandoff,
  onPlaybackFinished,
}: {
  source: number;
  onNativeSplashHandoff: () => void;
  onPlaybackFinished: () => void;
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

  return (
    <View style={styles.root} onLayout={onNativeSplashHandoff}>
      <VideoView
        player={player}
        style={styles.video}
        contentFit="cover"
        nativeControls={false}
      />
    </View>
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

export function AppLaunchScreen({ onNativeSplashHandoff, onPlaybackFinished }: AppLaunchScreenProps) {
  if (LAUNCH_VIDEO_SOURCE) {
    return (
      <LaunchVideo
        source={LAUNCH_VIDEO_SOURCE}
        onNativeSplashHandoff={onNativeSplashHandoff}
        onPlaybackFinished={onPlaybackFinished}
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

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: LAUNCH_SPLASH_BACKGROUND,
  },
  video: {
    ...StyleSheet.absoluteFillObject,
  },
});
