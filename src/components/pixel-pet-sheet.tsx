import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image as RNImage, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

type Sheet = { sheetWidth: number; frameWidth: number; frameHeight: number; frames: number };

function useSheet(source: number, frameCount: number, scale: number): Sheet {
  return useMemo(() => {
    const resolved = RNImage.resolveAssetSource(source);
    const w = (resolved?.width ?? 0) * scale;
    const h = (resolved?.height ?? 0) * scale;
    const frames = Math.max(1, frameCount);

    return { sheetWidth: w, frameWidth: w / frames, frameHeight: h, frames };
  }, [source, frameCount, scale]);
}

/**
 * Питомец из двух PNG-спрайтлистов: «стоит» (idle) и «бежит» (walk).
 * Пока идёт — крутится walk-лента и двигается по экрану; на паузе — idle-лента
 * (или статичный кадр, если в ней 1 кадр). Направление задаётся через scaleX.
 *
 * Важно: RN масштабирует картинки со сглаживанием — держи spритлист уже
 * увеличенным в редакторе и `scale = 1`, иначе пиксели замылятся.
 */
export type PixelPetSheetProps = {
  walkSource: number;
  walkFrames: number;
  idleSource: number;
  idleFrames: number;
  /** Кадров в секунду при беге. */
  walkFps?: number;
  /** Кадров в секунду для idle (если кадр один — игнорируется). */
  idleFps?: number;
  scale?: number;
  bottom?: number;
  /** Скорость перемещения, px/сек. */
  speed?: number;
  /** Перекрасить силуэт (для тёмной темы, где чёрный кот теряется). */
  tintColor?: string;
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function PixelPetSheet({
  walkSource,
  walkFrames,
  idleSource,
  idleFrames,
  walkFps = 8,
  idleFps = 3,
  scale = 1,
  bottom = 6,
  speed = 34,
  tintColor,
}: PixelPetSheetProps) {
  const { width: screenWidth } = useWindowDimensions();
  const walk = useSheet(walkSource, walkFrames, scale);
  const idle = useSheet(idleSource, idleFrames, scale);

  const [isWalking, setIsWalking] = useState(true);
  const [frame, setFrame] = useState(0);

  const active = isWalking ? walk : idle;
  const minX = 6;
  const maxX = Math.max(minX + 20, screenWidth - walk.frameWidth - 6);

  const tx = useSharedValue(rnd(minX, maxX));
  const sx = useSharedValue(Math.random() < 0.5 ? 1 : -1);

  const state = useRef({
    x: tx.value,
    dir: sx.value,
    walking: true,
    ticksLeft: Math.round(rnd(20, 44)),
    frame: 0,
    idleCounter: 0,
  });

  const tickMs = Math.max(60, Math.round(1000 / walkFps));
  const idleEvery = Math.max(1, Math.round(walkFps / Math.max(1, idleFps)));

  useEffect(() => {
    const id = setInterval(() => {
      const s = state.current;
      s.ticksLeft -= 1;

      if (s.walking) {
        s.x += s.dir * (speed * (tickMs / 1000));

        if (s.x <= minX) {
          s.x = minX;
          s.dir = 1;
          sx.value = withTiming(1, { duration: 120 });
        } else if (s.x >= maxX) {
          s.x = maxX;
          s.dir = -1;
          sx.value = withTiming(-1, { duration: 120 });
        }

        tx.value = withTiming(s.x, { duration: tickMs });
        s.frame = (s.frame + 1) % walk.frames;
        setFrame(s.frame);
      } else if (idle.frames > 1) {
        s.idleCounter += 1;
        if (s.idleCounter % idleEvery === 0) {
          s.frame = (s.frame + 1) % idle.frames;
          setFrame(s.frame);
        }
      }

      if (s.ticksLeft <= 0) {
        // 3 из 4 раз продолжаем гулять, иначе — стоим и отдыхаем.
        s.walking = Math.random() < 0.75;
        s.ticksLeft = Math.round(s.walking ? rnd(24, 60) : rnd(12, 30));
        s.frame = 0;
        s.idleCounter = 0;
        setFrame(0);

        if (s.walking) {
          s.dir = Math.random() < 0.5 ? 1 : -1;
          sx.value = withTiming(s.dir, { duration: 120 });
        }

        setIsWalking(s.walking);
      }
    }, tickMs);

    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idle.frames, idleEvery, maxX, speed, tickMs, walk.frames]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { scaleX: sx.value }],
  }));

  if (!active.frameWidth || !active.frameHeight) {
    return null;
  }

  return (
    <View pointerEvents="none" style={[styles.root, { bottom, height: active.frameHeight }]}>
      <Animated.View
        style={[
          styles.window,
          { width: active.frameWidth, height: active.frameHeight },
          animatedStyle,
        ]}
      >
        <Image
          source={isWalking ? walkSource : idleSource}
          tintColor={tintColor}
          contentFit="fill"
          style={{
            position: 'absolute',
            top: 0,
            left: -frame * active.frameWidth,
            width: active.sheetWidth,
            height: active.frameHeight,
          }}
          accessibilityIgnoresInvertColors
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  window: {
    position: 'absolute',
    left: 0,
    overflow: 'hidden',
  },
});
