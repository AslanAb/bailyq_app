import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import {
  DIALOGUE_TEXT_CLASS,
  getDialogueTextStyle,
  getFitContentDialogueTextStyle,
  normalizeDialogueText,
} from '@/src/components/auth/dialogue-text-styles';
import { TypewriterText } from '@/src/components/auth/typewriter-text';
import { useTypewriterText } from '@/src/hooks/use-typewriter-text';
import { ZhanekoColors } from '@/src/theme/colors';

const zhanekoAsking = require('@/assets/images/zhaneko/interested.png');

type AuthDialogueHeaderProps = {
  question: string;
  followUpQuestion?: string;
  userReply?: string;
  userReplySuffix?: string;
  characterImage?: number;
  animated?: boolean;
  fitContent?: boolean;
  topAction?: ReactNode;
  onCharacterPress?: () => void;
  characterPressDisabled?: boolean;
  characterAccessibilityLabel?: string;
};

function DialogueText({
  children,
  animated,
  visibleCount,
  showCursor,
  layoutText,
}: {
  children: string;
  animated: boolean;
  visibleCount: number;
  showCursor?: boolean;
  layoutText?: string;
}) {
  const textStyle = getDialogueTextStyle();

  if (animated) {
    return (
      <TypewriterText
        text={children}
        visibleCount={visibleCount}
        showCursor={showCursor}
        layoutText={layoutText}
      />
    );
  }

  if (Platform.OS === 'web') {
    return (
      <Text allowFontScaling={false} style={textStyle}>
        {children}
      </Text>
    );
  }

  return (
    <Text allowFontScaling={false} className={DIALOGUE_TEXT_CLASS} style={textStyle}>
      {children}
    </Text>
  );
}

function CharacterImage({
  source,
  style,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  source: number;
  style: object | object[];
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const image = <Image source={source} contentFit="contain" style={style} />;

  if (!onPress) {
    return image;
  }

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? 'Действие с персонажем'}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        disabled ? styles.characterPressDisabled : null,
        pressed && !disabled ? styles.characterPressPressed : null,
      ]}
    >
      {image}
    </Pressable>
  );
}

function BubbleTail({
  side,
  color,
  variant = 'default',
}: {
  side: 'left' | 'right';
  color: string;
  variant?: 'default' | 'fit';
}) {
  return (
    <View
      style={[
        side === 'right' ? styles.bubbleTailRight : styles.bubbleTailLeft,
        variant === 'fit' && side === 'right' ? styles.bubbleTailRightFit : null,
        variant === 'fit' && side === 'left' ? styles.bubbleTailLeftFit : null,
        { backgroundColor: color },
      ]}
    />
  );
}

function SpeechBubble({
  children,
  tail = 'right',
  align = 'start',
  showCursor = false,
  visibleCount,
  layoutText,
  animated = true,
}: {
  children: string;
  tail?: 'left' | 'right';
  align?: 'start' | 'end';
  showCursor?: boolean;
  visibleCount: number;
  layoutText?: string;
  animated?: boolean;
}) {
  const bubbleColor = ZhanekoColors.dialogueBubble;
  const tailElement = <BubbleTail side={tail} color={bubbleColor} />;

  return (
    <View
      style={[
        styles.bubbleRow,
        align === 'end' ? styles.bubbleRowEnd : styles.bubbleRowStart,
        align === 'end' && Platform.OS === 'web' ? styles.bubbleRowEndWeb : null,
      ]}
    >
      {tail === 'left' ? tailElement : null}
      <View
        style={[
          styles.bubble,
          Platform.OS === 'web' ? styles.bubbleWeb : null,
          { backgroundColor: bubbleColor },
        ]}
      >
        <DialogueText
          animated={animated}
          visibleCount={visibleCount}
          showCursor={showCursor}
          layoutText={layoutText}
        >
          {children}
        </DialogueText>
      </View>
      {tail === 'right' ? tailElement : null}
    </View>
  );
}

function FitContentDialogue({
  question,
  followUpQuestion,
  userReply,
  userReplySuffix = '',
  characterImage,
  animated,
  topAction,
  onCharacterPress,
  characterPressDisabled,
  characterAccessibilityLabel,
  questionVisibleCount,
  isQuestionComplete,
  shouldAnimateFollowUp,
  followUpVisibleCount,
  isFollowUpComplete,
  isQuestionCompleteForRender,
  replyText,
  replyLayoutText,
  replyDisplayVisibleCount,
  useReplyTypewriter,
  isReplyComplete,
}: AuthDialogueHeaderProps & {
  questionVisibleCount: number;
  isQuestionComplete: boolean;
  shouldAnimateFollowUp: boolean;
  followUpVisibleCount: number;
  isFollowUpComplete: boolean;
  isQuestionCompleteForRender: boolean;
  replyText: string;
  replyLayoutText: string;
  replyDisplayVisibleCount: number;
  useReplyTypewriter: boolean;
  isReplyComplete: boolean;
}) {
  const bubbleColor = ZhanekoColors.dialogueBubble;

  const renderBubble = (
    text: string,
    options: {
      bubbleKey: string;
      tail?: 'left' | 'right';
      animated?: boolean;
      visibleCount?: number;
      showCursor?: boolean;
      layoutText?: string;
      hidden?: boolean;
    }
  ) => {
    const displayText = normalizeDialogueText(text);

    if (options.hidden || !displayText) {
      return null;
    }

    const tail = options.tail ?? 'right';

    return (
      <View key={options.bubbleKey} style={styles.fitBubbleRow}>
        {[
          tail === 'left' ? (
            <BubbleTail key="tail-left" side="left" color={bubbleColor} variant="fit" />
          ) : null,
          <View key="bubble" style={[styles.fitBubble, { backgroundColor: bubbleColor }]}>
            {options.animated ? (
              <DialogueText
                animated
                visibleCount={options.visibleCount ?? displayText.length}
                showCursor={options.showCursor}
                layoutText={
                  options.layoutText ? normalizeDialogueText(options.layoutText) : undefined
                }
              >
                {displayText}
              </DialogueText>
            ) : (
              <RNText allowFontScaling={false} style={getFitContentDialogueTextStyle()}>
                {displayText}
              </RNText>
            )}
          </View>,
          tail === 'right' ? (
            <BubbleTail key="tail-right" side="right" color={bubbleColor} variant="fit" />
          ) : null,
        ]}
      </View>
    );
  };

  return (
    <View style={styles.fitRoot}>
      {[
        topAction ? (
          <View key="top-action" style={styles.topAction}>
            {topAction}
          </View>
        ) : null,
        <View key="content" style={styles.fitRow}>
          {[
            <View key="bubbles" style={styles.fitBubbleColumn}>
              {[
                renderBubble(question, {
                  bubbleKey: 'question',
                  animated,
                  visibleCount: animated ? questionVisibleCount : question.length,
                  showCursor: animated && !isQuestionComplete,
                }),
                followUpQuestion
                  ? renderBubble(followUpQuestion, {
                      bubbleKey: 'follow-up',
                      hidden: !shouldAnimateFollowUp,
                      animated: true,
                      visibleCount: shouldAnimateFollowUp ? followUpVisibleCount : 0,
                      showCursor: shouldAnimateFollowUp && !isFollowUpComplete,
                    })
                  : null,
                userReply
                  ? renderBubble(replyText, {
                      bubbleKey: 'reply',
                      tail: 'left',
                      hidden: !isQuestionCompleteForRender,
                      animated: useReplyTypewriter && !isReplyComplete,
                      visibleCount: isQuestionCompleteForRender ? replyDisplayVisibleCount : 0,
                      layoutText: replyLayoutText,
                      showCursor: useReplyTypewriter && !isReplyComplete,
                    })
                  : null,
              ]}
            </View>,
            <CharacterImage
              key="character"
              source={characterImage ?? zhanekoAsking}
              style={styles.fitCharacter}
              onPress={onCharacterPress}
              disabled={characterPressDisabled}
              accessibilityLabel={characterAccessibilityLabel}
            />,
          ]}
        </View>,
      ]}
    </View>
  );
}

export function AuthDialogueHeader({
  question,
  followUpQuestion,
  userReply,
  userReplySuffix = '',
  characterImage = zhanekoAsking,
  animated = true,
  fitContent = false,
  topAction,
  onCharacterPress,
  characterPressDisabled = false,
  characterAccessibilityLabel,
}: AuthDialogueHeaderProps) {
  const { isComplete: isQuestionComplete, visibleCount: questionVisibleCount } =
    useTypewriterText(question, { enabled: animated });

  const shouldAnimateFollowUp = Boolean(followUpQuestion && isQuestionComplete);

  const { isComplete: isFollowUpComplete, visibleCount: followUpVisibleCount } = useTypewriterText(
    followUpQuestion ?? '',
    {
      enabled: shouldAnimateFollowUp,
      startDelayMs: 250,
    }
  );

  const frozenReplyRef = useRef<string | null>(null);

  if (isQuestionComplete && userReply && !frozenReplyRef.current) {
    frozenReplyRef.current = userReply;
  }

  const replyAnimationText = frozenReplyRef.current ?? userReply ?? '';
  const shouldAnimateReply = Boolean(userReply && isQuestionComplete && frozenReplyRef.current);

  const { isComplete: isReplyComplete, visibleCount: replyAnimatedVisibleCount } = useTypewriterText(
    replyAnimationText,
    {
      enabled: shouldAnimateReply,
      startDelayMs: 250,
    }
  );

  const fullReplyText = userReply ? `${userReply}${userReplySuffix}` : '';
  const replyContent = isReplyComplete ? fullReplyText : replyAnimationText;
  const useReplyTypewriter = shouldAnimateReply && !isReplyComplete;
  const replyText = replyContent || fullReplyText;
  const replyLayoutText = isReplyComplete ? fullReplyText : replyAnimationText;
  const replyDisplayVisibleCount = useReplyTypewriter
    ? replyAnimatedVisibleCount
    : replyText.length;

  const questionVisibleCountForRender = animated ? questionVisibleCount : question.length;
  const isQuestionCompleteForRender = animated ? isQuestionComplete : true;

  if (fitContent) {
    return (
      <FitContentDialogue
        question={question}
        followUpQuestion={followUpQuestion}
        userReply={userReply}
        userReplySuffix={userReplySuffix}
        characterImage={characterImage}
        animated={animated}
        fitContent={fitContent}
        topAction={topAction}
        onCharacterPress={onCharacterPress}
        characterPressDisabled={characterPressDisabled}
        characterAccessibilityLabel={characterAccessibilityLabel}
        questionVisibleCount={questionVisibleCountForRender}
        isQuestionComplete={isQuestionComplete}
        shouldAnimateFollowUp={shouldAnimateFollowUp}
        followUpVisibleCount={followUpVisibleCount}
        isFollowUpComplete={isFollowUpComplete}
        isQuestionCompleteForRender={isQuestionCompleteForRender}
        replyText={replyText}
        replyLayoutText={replyLayoutText}
        replyDisplayVisibleCount={replyDisplayVisibleCount}
        useReplyTypewriter={useReplyTypewriter}
        isReplyComplete={isReplyComplete}
      />
    );
  }

  return (
    <View
      style={[
        styles.container,
        fitContent && styles.containerFitContent,
        !userReply && !followUpQuestion && !fitContent && styles.containerCompact,
        followUpQuestion && !userReply && !fitContent && styles.containerWithFollowUp,
        Platform.OS === 'web' && styles.containerWeb,
      ]}
    >
      {topAction ? <View style={styles.topAction}>{topAction}</View> : null}

      <LinearGradient
        colors={['transparent', ZhanekoColors.background]}
        style={styles.bottomFade}
      />

      <View style={[styles.content, Platform.OS === 'web' ? styles.contentWeb : null]}>
        <View
          style={[
            styles.dialogueColumn,
            !userReply && styles.dialogueColumnCompact,
            fitContent && styles.dialogueColumnFitContent,
            Platform.OS === 'web' ? styles.dialogueColumnWeb : null,
          ]}
        >
          <SpeechBubble
            tail="right"
            align="end"
            animated={animated}
            showCursor={animated && !isQuestionComplete}
            visibleCount={questionVisibleCountForRender}
          >
            {question}
          </SpeechBubble>
          {followUpQuestion ? (
            <View style={!shouldAnimateFollowUp ? styles.hiddenReply : undefined}>
              <SpeechBubble
                tail="right"
                align="end"
                showCursor={shouldAnimateFollowUp && !isFollowUpComplete}
                visibleCount={shouldAnimateFollowUp ? followUpVisibleCount : 0}
              >
                {followUpQuestion}
              </SpeechBubble>
            </View>
          ) : null}
          {userReply ? (
            <View style={!isQuestionCompleteForRender ? styles.hiddenReply : undefined}>
              <SpeechBubble
                tail="left"
                showCursor={useReplyTypewriter && !isReplyComplete}
                visibleCount={isQuestionCompleteForRender ? replyDisplayVisibleCount : 0}
                layoutText={replyLayoutText}
              >
                {replyText}
              </SpeechBubble>
            </View>
          ) : null}
        </View>

        <CharacterImage
          source={characterImage}
          style={[styles.character, Platform.OS === 'web' ? styles.characterWeb : null]}
          onPress={onCharacterPress}
          disabled={characterPressDisabled}
          accessibilityLabel={characterAccessibilityLabel}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fitRoot: {
    width: '100%',
    marginBottom: 8,
    minHeight: 200,
    position: 'relative',
  },
  fitRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  fitBubbleColumn: {
    flex: 1,
    minWidth: 0,
    gap: 12,
    paddingBottom: 56,
    paddingRight: 8,
    alignItems: 'stretch',
  },
  fitBubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    width: '100%',
  },
  fitBubble: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'web' ? 12 : 10,
  },
  fitCharacter: {
    width: 168,
    height: 220,
    flexShrink: 0,
    marginBottom: -8,
  },
  characterPressDisabled: {
    opacity: 0.6,
  },
  characterPressPressed: {
    opacity: 0.85,
  },
  container: {
    height: 232,
    marginBottom: 8,
    overflow: 'hidden',
  },
  containerWeb: {
    height: undefined,
    minHeight: 200,
    overflow: 'visible',
    width: '100%',
  },
  containerCompact: {
    height: 200,
  },
  containerWithFollowUp: {
    height: 268,
  },
  containerFitContent: {
    height: undefined,
    minHeight: 200,
  },
  topAction: {
    position: 'absolute',
    top: 0,
    right: 0,
    zIndex: 2,
  },
  bottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 72,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingLeft: 4,
    paddingRight: 0,
  },
  contentWeb: {
    width: '100%',
    overflow: 'visible',
  },
  dialogueColumn: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 52,
    paddingRight: 12,
  },
  dialogueColumnWeb: {
    overflow: 'visible',
  },
  dialogueColumnCompact: {
    paddingBottom: 64,
  },
  dialogueColumnFitContent: {
    paddingTop: 8,
    paddingBottom: 56,
  },
  hiddenReply: {
    opacity: 0,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    flexWrap: 'nowrap',
    flexShrink: 1,
  },
  bubbleRowStart: {
    alignSelf: 'flex-start',
  },
  bubbleRowEnd: {
    alignSelf: 'flex-end',
    marginRight: -4,
  },
  bubbleRowEndWeb: {
    width: '100%',
    justifyContent: 'flex-end',
    marginRight: 0,
  },
  bubble: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'web' ? 12 : 10,
    maxWidth: '100%',
    flexShrink: 1,
    minWidth: 0,
    alignSelf: 'flex-start',
    overflow: Platform.OS === 'web' ? 'visible' : 'hidden',
  },
  bubbleWeb: {
    alignSelf: 'flex-end',
  },
  bubbleTailRight: {
    width: 9,
    height: 9,
    marginLeft: -4.5,
    flexShrink: 0,
    transform: [{ rotate: '45deg' }],
  },
  bubbleTailRightFit: {
    marginBottom: 14,
  },
  bubbleTailLeft: {
    width: 9,
    height: 9,
    marginRight: -4.5,
    flexShrink: 0,
    transform: [{ rotate: '45deg' }],
  },
  bubbleTailLeftFit: {
    marginBottom: 14,
  },
  character: {
    width: 168,
    height: 220,
    marginBottom: -8,
    marginLeft: -8,
    flexShrink: 0,
  },
  characterWeb: {
    marginLeft: 0,
  },
});
