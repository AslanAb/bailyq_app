import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useRefreshDailyQuoteMutation } from '@/src/features/daily-quote/daily-quote.mutations';
import { useDailyQuoteQuery } from '@/src/features/daily-quote/daily-quote.queries';
import { normalizeQuoteCurrencyToTenge } from '@/src/lib/quote-currency';
import { showErrorToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';
import { ZHANEKO_DARK_PALETTE } from '@/src/theme/themes';
import { interFont } from '@/src/theme/typography';

const zhanekoHappy = require('@/assets/images/zhaneko/happy.png');

const QUOTE_ACCENT = ZHANEKO_DARK_PALETTE.violet;
const CARD_RADIUS = 22;

function splitDailyQuoteDisplay(text: string): { title: string; body: string | null } {
  const normalized = normalizeQuoteCurrencyToTenge(text.replace(/\s*\n+\s*/g, '\n').trim());
  const lines = normalized.split('\n').map((line) => line.trim()).filter(Boolean);

  if (lines.length >= 2) {
    return { title: lines[0], body: lines.slice(1).join(' ') };
  }

  const single = lines[0] ?? normalized;
  const sentenceMatch = single.match(/^(.+?[.!?])\s+(.+)$/);

  if (sentenceMatch && sentenceMatch[2].length >= 20) {
    return { title: sentenceMatch[1], body: sentenceMatch[2] };
  }

  if (single.length > 90) {
    const dotIndex = single.indexOf('. ');

    if (dotIndex > 20 && dotIndex < 100) {
      return {
        title: single.slice(0, dotIndex + 1),
        body: single.slice(dotIndex + 2),
      };
    }
  }

  return { title: single, body: null };
}

function SparkleIcon({ size = 14, style }: { size?: number; style?: object }) {
  return (
    <View style={style}>
      <Ionicons name="sparkles" size={size} color={QUOTE_ACCENT} />
    </View>
  );
}

function DailyQuoteCardShell({
  children,
  onCharacterPress,
  characterPressDisabled,
  showCharacter = true,
}: {
  children: ReactNode;
  onCharacterPress?: () => void;
  characterPressDisabled?: boolean;
  showCharacter?: boolean;
}) {
  const styles = makeStyles();

  return (
    <View style={[styles.card, showCharacter ? styles.cardWithCharacter : null]}>
      <View style={[styles.contentRow, showCharacter ? styles.contentRowWithCharacter : null]}>
        <View style={styles.textColumn}>{children}</View>
      </View>

      {showCharacter ? (
        <View pointerEvents="box-none" style={styles.characterColumn}>
          <Pressable
            accessibilityLabel="Обновить мысль дня"
            accessibilityRole="button"
            disabled={characterPressDisabled || !onCharacterPress}
            onPress={onCharacterPress}
            style={({ pressed }) => [
              styles.characterPressable,
              characterPressDisabled ? styles.characterDisabled : null,
              pressed && !characterPressDisabled ? styles.characterPressed : null,
            ]}
          >
            <Image
              source={zhanekoHappy}
              contentFit="contain"
              contentPosition="bottom"
              style={styles.characterImage}
            />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function DailyQuoteHeader() {
  const styles = makeStyles();

  return (
    <View style={styles.headerRow}>
      <SparkleIcon size={14} />
      <Text style={styles.headerLabel}>Совет от Zhaneko</Text>
    </View>
  );
}

function DailyQuoteSkeleton() {
  const styles = makeStyles();

  return (
    <DailyQuoteCardShell showCharacter={false}>
      <View style={styles.headerSkeleton} />
      <View style={styles.titleSkeleton} />
      <View style={styles.bodySkeleton} />
      <View style={[styles.bodySkeleton, styles.bodySkeletonShort]} />
    </DailyQuoteCardShell>
  );
}

export function HomeDailyQuoteSkeleton() {
  return <DailyQuoteSkeleton />;
}

export function HomeDailyQuoteSection() {
  const styles = makeStyles();
  const { data, isLoading, isError, refetch, isFetching } = useDailyQuoteQuery();
  const refreshMutation = useRefreshDailyQuoteMutation();

  const isRefreshing = refreshMutation.isPending || (isFetching && !isLoading);

  const handleRefresh = () => {
    refreshMutation.mutate(undefined, {
      onError: (error) => {
        showErrorToast({
          text1: 'Не удалось обновить',
          text2: error instanceof Error ? error.message : 'Попробуйте позже.',
        });
      },
    });
  };

  if (isLoading) {
    return <DailyQuoteSkeleton />;
  }

  if (refreshMutation.isPending) {
    return (
      <DailyQuoteCardShell characterPressDisabled showCharacter>
        <DailyQuoteHeader />
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={QUOTE_ACCENT} />
          <Text style={styles.titleText}>Подожди немного, я делаю анализ...</Text>
        </View>
      </DailyQuoteCardShell>
    );
  }

  if (isError && !data) {
    return (
      <View style={styles.errorCard}>
        <VStack space="xs">
          <Text style={styles.errorText}>Не удалось загрузить мысль дня.</Text>
          <Pressable onPress={() => void refetch()} style={styles.retryButton}>
            <Text style={styles.retryText}>Повторить</Text>
          </Pressable>
        </VStack>
      </View>
    );
  }

  if (!data?.quote_text) {
    return null;
  }

  const quote = splitDailyQuoteDisplay(data.quote_text);

  return (
    <DailyQuoteCardShell
      onCharacterPress={handleRefresh}
      characterPressDisabled={isRefreshing}
      showCharacter
    >
      <DailyQuoteHeader />
      <Text style={styles.titleText}>{quote.title}</Text>
      {quote.body ? <Text style={styles.bodyText}>{quote.body}</Text> : null}
    </DailyQuoteCardShell>
  );
}

const CHARACTER_WIDTH = 100;
const CHARACTER_MIN_HEIGHT = 120;

const makeStyles = () =>
  StyleSheet.create({
    card: {
      width: '100%',
      position: 'relative',
      borderRadius: CARD_RADIUS,
      borderWidth: 1,
      borderColor: `${QUOTE_ACCENT}33`,
      backgroundColor: ZhanekoColors.card,
      overflow: 'hidden',
    },
    cardWithCharacter: {
      minHeight: CHARACTER_MIN_HEIGHT,
    },
    contentRow: {
      flexDirection: 'row',
    },
    contentRowWithCharacter: {
      paddingRight: CHARACTER_WIDTH - 8,
    },
    textColumn: {
      flex: 1,
      minWidth: 0,
      paddingTop: 10,
      paddingBottom: 10,
      paddingLeft: 14,
      paddingRight: 6,
      gap: 5,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    headerLabel: {
      color: QUOTE_ACCENT,
      fontFamily: interFont('500'),
      fontSize: 13,
      lineHeight: 18,
    },
    titleText: {
      color: ZhanekoColors.text,
      fontFamily: interFont('400'),
      fontSize: 13,
      lineHeight: 18,
    },
    bodyText: {
      color: ZhanekoColors.textMutedLight,
      fontFamily: interFont('400'),
      fontSize: 12,
      lineHeight: 17,
    },
    loadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    characterColumn: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      width: CHARACTER_WIDTH,
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    characterPressable: {
      width: CHARACTER_WIDTH,
      flex: 1,
      justifyContent: 'flex-end',
    },
    characterImage: {
      width: CHARACTER_WIDTH,
      minHeight: CHARACTER_MIN_HEIGHT,
      height: '100%',
    },
    characterDisabled: {
      opacity: 0.6,
    },
    characterPressed: {
      opacity: 0.85,
    },
    headerSkeleton: {
      width: 120,
      height: 12,
      borderRadius: 999,
      backgroundColor: ZhanekoColors.grayOverlayStrong,
    },
    titleSkeleton: {
      width: '88%',
      height: 14,
      borderRadius: 999,
      backgroundColor: ZhanekoColors.grayOverlayStrong,
    },
    bodySkeleton: {
      width: '96%',
      height: 12,
      borderRadius: 999,
      backgroundColor: ZhanekoColors.grayOverlay,
    },
    bodySkeletonShort: {
      width: '72%',
    },
    errorCard: {
      borderRadius: 22,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: ZhanekoColors.border,
      backgroundColor: ZhanekoColors.card,
      paddingHorizontal: 20,
      paddingVertical: 16,
    },
    errorText: {
      color: ZhanekoColors.textMuted,
      fontFamily: interFont('400'),
      fontSize: 13,
      lineHeight: 18,
    },
    retryButton: {
      alignSelf: 'flex-start',
      borderRadius: 999,
      backgroundColor: ZhanekoColors.grayOverlayStrong,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    retryText: {
      color: ZhanekoColors.text,
      fontFamily: interFont('500'),
      fontSize: 13,
      lineHeight: 18,
    },
  });
