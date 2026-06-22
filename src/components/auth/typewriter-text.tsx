import { Platform, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import {
  DIALOGUE_CURSOR_CLASS,
  DIALOGUE_TEXT_CLASS,
  dialogueTextStyles,
  getDialogueCursorStyle,
  getDialogueTextStyle,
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
    flexShrink: 1,
    maxWidth: '100%',
    width: '100%',
  },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    flexShrink: 1,
    maxWidth: '100%',
    width: '100%',
  },
  ghost: {
    opacity: 0,
  },
  visible: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '100%',
  },
  cursorHidden: {
    opacity: 0,
  },
  webText: {
    maxWidth: '100%',
    alignSelf: 'flex-start',
    flexShrink: 1,
  },
});

export function TypewriterText({
  text,
  visibleCount,
  showCursor = false,
  layoutText,
}: TypewriterTextProps) {
  const visible = text.slice(0, visibleCount);
  const textStyle = getDialogueTextStyle();
  const cursorStyle = getDialogueCursorStyle();

  if (Platform.OS === 'web') {
    return (
      <View style={styles.webText}>
        <Text allowFontScaling={false} style={textStyle}>
          {visible}
          {showCursor ? (
            <Text allowFontScaling={false} style={cursorStyle}>
              {CURSOR}
            </Text>
          ) : null}
        </Text>
      </View>
    );
  }

  const ghostText = layoutText ?? text;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.line, styles.ghost]}>
        <Text
          allowFontScaling={false}
          className={DIALOGUE_TEXT_CLASS}
          style={[dialogueTextStyles.text, textStyle]}
        >
          {ghostText}
        </Text>
        <Text allowFontScaling={false} className={DIALOGUE_CURSOR_CLASS} style={cursorStyle}>
          {CURSOR}
        </Text>
      </View>
      <View style={[styles.line, styles.visible]}>
        <Text
          allowFontScaling={false}
          className={DIALOGUE_TEXT_CLASS}
          style={[dialogueTextStyles.text, textStyle]}
        >
          {visible}
        </Text>
        <Text
          allowFontScaling={false}
          className={DIALOGUE_CURSOR_CLASS}
          style={[cursorStyle, !showCursor ? styles.cursorHidden : undefined]}
        >
          {CURSOR}
        </Text>
      </View>
    </View>
  );
}
