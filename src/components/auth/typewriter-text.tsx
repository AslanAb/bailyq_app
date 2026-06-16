import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import {
  DIALOGUE_CURSOR_CLASS,
  DIALOGUE_TEXT_CLASS,
} from '@/src/components/auth/dialogue-text-styles';

type TypewriterTextProps = {
  text: string;
  visibleCount: number;
  showCursor?: boolean;
  layoutText?: string;
};

const CURSOR = '▍';

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    alignSelf: 'flex-start',
    flexShrink: 0,
  },
  line: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'center',
    flexShrink: 0,
  },
  ghost: {
    opacity: 0,
  },
  visible: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  cursorHidden: {
    opacity: 0,
  },
});

export function TypewriterText({
  text,
  visibleCount,
  showCursor = false,
  layoutText,
}: TypewriterTextProps) {
  const visible = text.slice(0, visibleCount);
  const ghostText = layoutText ?? text;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.line, styles.ghost]}>
        <Text allowFontScaling={false} className={DIALOGUE_TEXT_CLASS}>
          {ghostText}
        </Text>
        <Text allowFontScaling={false} className={DIALOGUE_CURSOR_CLASS}>
          {CURSOR}
        </Text>
      </View>
      <View style={[styles.line, styles.visible]}>
        <Text allowFontScaling={false} className={DIALOGUE_TEXT_CLASS}>
          {visible}
        </Text>
        <Text
          allowFontScaling={false}
          className={DIALOGUE_CURSOR_CLASS}
          style={!showCursor ? styles.cursorHidden : undefined}
        >
          {CURSOR}
        </Text>
      </View>
    </View>
  );
}
