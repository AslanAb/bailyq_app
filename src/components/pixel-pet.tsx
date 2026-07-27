import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';

import { ZhanekoColors } from '@/src/theme/colors';

const PX = 4; // размер «пикселя»
const PAD = 1; // запас на обводку по краям
const GRID_W = 18;
const GRID_H = 14;
const CAT_W = (GRID_W + PAD * 2) * PX;
const CAT_H = (GRID_H + PAD * 2) * PX;
const WALK_SPEED = 9;
const TICK_MS = 150;

type Pose = 'walk' | 'sit' | 'sleep';
type Pixel = [number, number, string];

// Заливка спрайта (без обводки) — кот смотрит вправо; налево делаем через scaleX.
function buildCatFill(pose: Pose, frame: number, c: Record<string, string>): Pixel[] {
  const px: Pixel[] = [];
  const put = (x: number, y: number, color: string) => px.push([x, y, color]);
  const rect = (x0: number, x1: number, y0: number, y1: number, color: string) => {
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        put(x, y, color);
      }
    }
  };

  const sitting = pose === 'sit' || pose === 'sleep';
  const sleeping = pose === 'sleep';

  // хвост (загиб слева)
  put(2, 3, c.body);
  put(2, 4, c.body);
  put(2, 5, c.body);
  put(3, 3, c.body);
  put(3, 4, c.body);
  put(3, 6, c.body);

  // тело
  rect(4, 14, 7, 7, c.body);
  rect(3, 14, 8, 9, c.body);
  rect(3, 13, 10, 10, c.body);
  rect(4, 12, 11, 11, c.body);
  // животик
  rect(6, 11, 10, 10, c.belly);

  // уши
  put(11, 0, c.body);
  put(11, 1, c.body);
  put(12, 1, c.body);
  put(12, 2, c.pink);
  put(16, 0, c.body);
  put(16, 1, c.body);
  put(15, 1, c.body);
  put(15, 2, c.pink);

  // голова
  rect(12, 15, 2, 2, c.body);
  rect(11, 16, 3, 6, c.body);

  // ошейник
  put(11, 7, c.collar);
  put(12, 7, c.collar);
  put(13, 7, c.collar);

  // глаза
  if (sleeping) {
    put(12, 4, c.line);
    put(15, 4, c.line);
  } else {
    put(12, 4, c.eye);
    put(15, 4, c.eye);
  }
  // щёчки
  put(11, 5, c.pink);
  put(16, 5, c.pink);
  // нос
  put(13, 5, c.nose);
  put(14, 5, c.nose);

  // лапы
  if (sitting) {
    put(5, 12, c.body);
    put(6, 12, c.body);
    put(9, 12, c.body);
    put(10, 12, c.body);
  } else if (frame === 0) {
    put(4, 12, c.body);
    put(5, 12, c.body);
    put(10, 12, c.body);
    put(11, 12, c.body);
  } else {
    put(6, 12, c.body);
    put(7, 12, c.body);
    put(8, 12, c.body);
    put(9, 12, c.body);
  }

  return px;
}

// Добавляем тёмную обводку: любой пустой пиксель, касающийся заливки, становится контуром.
function withOutline(fill: Pixel[], outlineColor: string): Pixel[] {
  const filled = new Set(fill.map(([x, y]) => `${x},${y}`));
  const outline = new Set<string>();

  for (const [x, y] of fill) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue;
        const key = `${x + dx},${y + dy}`;
        if (!filled.has(key)) {
          outline.add(key);
        }
      }
    }
  }

  const outlinePixels: Pixel[] = [...outline].map((key) => {
    const [x, y] = key.split(',').map(Number);
    return [x, y, outlineColor];
  });

  // сначала контур (сзади), затем заливка
  return [...outlinePixels, ...fill];
}

const POSES: Pose[] = ['walk', 'walk', 'walk', 'sit', 'sleep'];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Живой пиксельный котёнок: бродит по нижней кромке, садится, иногда засыпает.
 * Обводка строится автоматически, ошейник — в цвете акцента.
 */
export function PixelPet({ bottom = 6 }: { bottom?: number }) {
  const { width } = useWindowDimensions();
  const minX = 6;
  const maxX = Math.max(minX + 20, width - CAT_W - 6);

  const tx = useSharedValue(rnd(minX, maxX));
  const sx = useSharedValue(Math.random() < 0.5 ? 1 : -1);

  const [pose, setPose] = useState<Pose>('walk');
  const [frame, setFrame] = useState(0);

  const state = useRef({
    x: tx.value,
    dir: sx.value,
    pose: 'walk' as Pose,
    ticksLeft: Math.round(rnd(14, 30)),
  });

  useEffect(() => {
    const id = setInterval(() => {
      const s = state.current;
      s.ticksLeft -= 1;

      if (s.pose === 'walk') {
        s.x += s.dir * WALK_SPEED;

        if (s.x <= minX) {
          s.x = minX;
          s.dir = 1;
          sx.value = withTiming(1, { duration: 120 });
        } else if (s.x >= maxX) {
          s.x = maxX;
          s.dir = -1;
          sx.value = withTiming(-1, { duration: 120 });
        }

        tx.value = withTiming(s.x, { duration: TICK_MS });
        setFrame((f) => (f === 0 ? 1 : 0));
      }

      if (s.ticksLeft <= 0) {
        const next = POSES[Math.floor(rnd(0, POSES.length))];
        s.pose = next;
        s.ticksLeft = next === 'walk' ? Math.round(rnd(16, 34)) : Math.round(rnd(12, 30));

        if (next === 'walk') {
          s.dir = Math.random() < 0.5 ? 1 : -1;
          sx.value = withTiming(s.dir, { duration: 120 });
        }

        setPose(next);
      }
    }, TICK_MS);

    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { scaleX: sx.value }],
  }));

  const palette = {
    body: '#F4EFE6',
    belly: '#D9DEE4',
    pink: '#F2A9B0',
    eye: '#2E2A26',
    line: '#8C8A86',
    nose: '#E08D84',
    collar: ZhanekoColors.buttonPrimaryBg,
  };
  const outlineColor = '#2E2A26';

  const pixels = withOutline(buildCatFill(pose, frame, palette), outlineColor);

  return (
    <View pointerEvents="none" style={[styles.root, { bottom }]}>
      <Animated.View style={[styles.sprite, animatedStyle]}>
        <Svg width={CAT_W} height={CAT_H}>
          {pixels.map(([x, y, color], index) => (
            <Rect
              key={index}
              x={(x + PAD) * PX}
              y={(y + PAD) * PX}
              width={PX}
              height={PX}
              fill={color}
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: CAT_H,
  },
  sprite: {
    position: 'absolute',
    left: 0,
    width: CAT_W,
    height: CAT_H,
  },
});
