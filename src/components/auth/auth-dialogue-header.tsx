import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { DIALOGUE_TEXT_CLASS } from '@/src/components/auth/dialogue-text-styles';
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
};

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
  const tailElement =
    tail === 'left' ? <View style={styles.bubbleTailLeft} /> : <View style={styles.bubbleTailRight} />;

  return (
    <View style={[styles.bubbleRow, align === 'end' ? styles.bubbleRowEnd : styles.bubbleRowStart]}>
      {tail === 'left' ? tailElement : null}
      <View style={styles.bubble}>
        {animated ? (
          <TypewriterText
            text={children}
            visibleCount={visibleCount}
            showCursor={showCursor}
            layoutText={layoutText}
          />
        ) : (
          <Text allowFontScaling={false} className={DIALOGUE_TEXT_CLASS}>
            {children}
          </Text>
        )}
      </View>
      {tail === 'right' ? tailElement : null}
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

  return (
    <View
      style={[
        styles.container,
        fitContent && styles.containerFitContent,
        !userReply && !followUpQuestion && !fitContent && styles.containerCompact,
        followUpQuestion && !userReply && !fitContent && styles.containerWithFollowUp,
      ]}
    >
      {topAction ? <View style={styles.topAction}>{topAction}</View> : null}

      <LinearGradient
        colors={['transparent', ZhanekoColors.background]}
        style={styles.bottomFade}
      />

      <View style={styles.content}>
        <View
          style={[
            styles.dialogueColumn,
            !userReply && styles.dialogueColumnCompact,
            fitContent && styles.dialogueColumnFitContent,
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

        <Image source={characterImage} contentFit="contain" style={styles.character} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 232,
    marginBottom: 8,
    overflow: 'hidden',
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
  dialogueColumn: {
    flex: 1,
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 52,
    paddingRight: 0,
    zIndex: 1,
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
    flexShrink: 0,
  },
  bubbleRowStart: {
    alignSelf: 'flex-start',
  },
  bubbleRowEnd: {
    alignSelf: 'flex-end',
    marginRight: -4,
  },
  bubble: {
    backgroundColor: ZhanekoColors.dialogueBubble,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: 280,
    alignSelf: 'flex-start',
    flexShrink: 0,
  },
  bubbleTailRight: {
    width: 0,
    height: 0,
    marginLeft: -1,
    flexShrink: 0,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderLeftWidth: 9,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: ZhanekoColors.dialogueBubble,
  },
  bubbleTailLeft: {
    width: 0,
    height: 0,
    marginRight: -1,
    flexShrink: 0,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderRightWidth: 9,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: ZhanekoColors.dialogueBubble,
  },
  character: {
    width: 168,
    height: 220,
    marginBottom: -8,
    marginLeft: -8,
  },
});
