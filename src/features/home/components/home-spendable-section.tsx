import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { type ReactNode, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { type AppBottomSheetModalRef } from '@/src/components/app-bottom-sheet-modal';
import { TodaySpendableBreakdownModal } from '@/src/features/home/components/today-spendable-breakdown-modal';
import { BalanceBreakdownModal } from '@/src/features/home/components/balance-breakdown-modal';
import { FreeMoneyBreakdownModal } from '@/src/features/home/components/free-money-breakdown-modal';
import { SalaryDaySheet } from '@/src/features/profile/components/salary-day-sheet';
import { HomeDashboard } from '@/src/features/home/home.types';
import { formatCurrency } from '@/src/lib/formatters';
import { useTimeOfDayPeriod, type TimeOfDayPeriod } from '@/src/lib/time-of-day-greeting';
import { ZhanekoColors } from '@/src/theme/colors';
import { ZHANEKO_DARK_PALETTE } from '@/src/theme/themes';
import { interFont } from '@/src/theme/typography';

const DAY_IMAGES: Record<TimeOfDayPeriod, number> = {
  morning: require('@/assets/images/day_img/morning.png'),
  day: require('@/assets/images/day_img/day.png'),
  evening: require('@/assets/images/day_img/evening.png'),
  night: require('@/assets/images/day_img/night.png'),
};

const CARD_RADIUS = 22;
const MINI_CARD_RADIUS = 16;
const ILLUSTRATION_WIDTH = 112;
const ILLUSTRATION_HEIGHT = 88;
const ILLUSTRATION_RADIUS = 14;
const CARD_BACKGROUND = ZHANEKO_DARK_PALETTE.surfaceElevated;

function formatTodayShortLabel(date = new Date()) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}

function formatDaysUntilSalary(count: number | null) {
  if (count == null) {
    return '—';
  }

  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) {
    return `${count} день`;
  }

  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return `${count} дня`;
  }

  return `${count} дней`;
}

function MiniMetricCard({
  accent = 'neutral',
  icon,
  label,
  value,
  valueColor,
  onPress,
  accessibilityLabel,
}: {
  accent?: 'neutral' | 'mint' | 'balance';
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  value: string;
  valueColor?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const accentStyles = {
    neutral: styles.miniCardNeutral,
    mint: styles.miniCardMint,
    balance: styles.miniCardBalance,
  } as const;

  const iconAccentColors = {
    neutral: ZhanekoColors.textMutedLight,
    mint: ZHANEKO_DARK_PALETTE.mint,
    balance: ZHANEKO_DARK_PALETTE.warning,
  } as const;

  const cardSurfaceStyle = [styles.miniCard, accentStyles[accent]];

  const cardInner = (
    <View style={styles.miniCardInner}>
      <View style={styles.miniCardIconWrap}>
        <Feather name={icon} size={16} color={iconAccentColors[accent]} />
      </View>
      <View style={styles.miniCardText}>
        <Text style={styles.miniCardLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text
          style={[styles.miniCardValue, valueColor ? { color: valueColor } : null]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {value}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.miniCardContainer}>
      {onPress ? (
        <Pressable
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="button"
          onPress={onPress}
          style={({ pressed }) => [
            styles.miniCardPressable,
            pressed ? styles.miniCardPressed : null,
          ]}
        >
          <View style={cardSurfaceStyle}>{cardInner}</View>
        </Pressable>
      ) : (
        <View style={cardSurfaceStyle}>{cardInner}</View>
      )}
    </View>
  );
}

function SpendableCardShell({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

function DayIllustration({ period }: { period: TimeOfDayPeriod }) {
  return (
    <View style={styles.illustrationWrap}>
      <Image
        source={DAY_IMAGES[period]}
        contentFit="cover"
        style={styles.illustrationImage}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

function SpendableSkeleton() {
  return (
    <SpendableCardShell>
      <View style={styles.heroRow}>
        <View style={styles.heroText}>
          <View style={styles.labelSkeleton} />
          <View style={styles.amountSkeleton} />
          <View style={styles.subAmountSkeleton} />
        </View>
        <View style={styles.illustrationPlaceholder} />
      </View>

      <View style={styles.miniCardsRow}>
        <View style={styles.miniCardContainer}>
          <View style={[styles.miniCard, styles.miniCardNeutral, styles.miniCardSkeleton]} />
        </View>
        <View style={styles.miniCardContainer}>
          <View style={[styles.miniCard, styles.miniCardMint, styles.miniCardSkeleton]} />
        </View>
        <View style={styles.miniCardContainer}>
          <View style={[styles.miniCard, styles.miniCardBalance, styles.miniCardSkeleton]} />
        </View>
      </View>
    </SpendableCardShell>
  );
}

export function HomeSpendableSkeleton() {
  return <SpendableSkeleton />;
}

export function HomeSpendableSection({ data }: { data: HomeDashboard }) {
  const salaryDaySheetRef = useRef<AppBottomSheetModalRef>(null);
  const [isFreeMoneyModalVisible, setIsFreeMoneyModalVisible] = useState(false);
  const [isBalanceModalVisible, setIsBalanceModalVisible] = useState(false);
  const [isTodaySpendableModalVisible, setIsTodaySpendableModalVisible] = useState(false);
  const timeOfDayPeriod = useTimeOfDayPeriod();
  const todayLabel = formatTodayShortLabel();
  const salaryDaysLabel = formatDaysUntilSalary(data.daysUntilNextSalary);

  return (
    <>
      <SpendableCardShell>
        <View style={styles.heroRow}>
          <Pressable
            accessibilityLabel="Как считается сумма «Можно сегодня»"
            accessibilityRole="button"
            onPress={() => setIsTodaySpendableModalVisible(true)}
            style={({ pressed }) => [styles.heroText, pressed ? styles.heroTextPressed : null]}
          >
            <Text style={styles.heroLabel}>Сегодня можно потратить</Text>
            <Text style={styles.heroAmount}>{formatCurrency(data.todaySpendable)}</Text>
            <Text style={styles.heroSubAmount}>
              В след. дни: {formatCurrency(data.nextDaysSpendable)}
            </Text>
          </Pressable>

          <DayIllustration period={timeOfDayPeriod} />
        </View>

        <View style={styles.miniCardsRow}>
          <MiniMetricCard
            accent="neutral"
            icon="calendar"
            label={todayLabel}
            value={salaryDaysLabel}
            accessibilityLabel="Изменить плановую дату зарплаты"
            onPress={() => salaryDaySheetRef.current?.present()}
          />
          <MiniMetricCard
            accent="mint"
            icon="credit-card"
            label="Свободно"
            value={formatCurrency(data.freeMoney)}
            valueColor={ZHANEKO_DARK_PALETTE.mint}
            accessibilityLabel="Как считается сумма «Свободно»"
            onPress={() => setIsFreeMoneyModalVisible(true)}
          />
          <MiniMetricCard
            accent="balance"
            icon="pie-chart"
            label="Баланс"
            value={formatCurrency(data.currentBalance)}
            accessibilityLabel="Как считается сумма «Баланс»"
            onPress={() => setIsBalanceModalVisible(true)}
          />
        </View>
      </SpendableCardShell>

      <SalaryDaySheet ref={salaryDaySheetRef} salaryDayOfMonth={data.salaryDayOfMonth} />

      <FreeMoneyBreakdownModal
        data={data}
        visible={isFreeMoneyModalVisible}
        onClose={() => setIsFreeMoneyModalVisible(false)}
      />

      <BalanceBreakdownModal
        data={data}
        visible={isBalanceModalVisible}
        onClose={() => setIsBalanceModalVisible(false)}
      />

      <TodaySpendableBreakdownModal
        data={data}
        visible={isTodaySpendableModalVisible}
        onClose={() => setIsTodaySpendableModalVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: CARD_RADIUS,
    backgroundColor: CARD_BACKGROUND,
    borderWidth: 1,
    borderColor: `${ZHANEKO_DARK_PALETTE.border}88`,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 14,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  heroText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  heroTextPressed: {
    opacity: 0.82,
  },
  heroLabel: {
    color: ZhanekoColors.text,
    fontFamily: interFont('400'),
    fontSize: 13,
    lineHeight: 18,
  },
  heroAmount: {
    color: ZhanekoColors.text,
    fontFamily: interFont('700'),
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.5,
  },
  heroSubAmount: {
    color: ZhanekoColors.textMuted,
    fontFamily: interFont('400'),
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  illustrationPlaceholder: {
    width: ILLUSTRATION_WIDTH,
    height: ILLUSTRATION_HEIGHT,
    backgroundColor: ZhanekoColors.grayOverlay,
    flexShrink: 0,
    marginLeft: 'auto',
    borderRadius: ILLUSTRATION_RADIUS,
  },
  illustrationWrap: {
    width: ILLUSTRATION_WIDTH,
    height: ILLUSTRATION_HEIGHT,
    flexShrink: 0,
    overflow: 'hidden',
    marginLeft: 'auto',
    borderRadius: ILLUSTRATION_RADIUS,
  },
  illustrationImage: {
    width: '100%',
    height: '100%',
    borderRadius: ILLUSTRATION_RADIUS,
  },
  miniCardsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniCardContainer: {
    flex: 1,
    minWidth: 0,
  },
  miniCardPressable: {
    width: '100%',
  },
  miniCard: {
    width: '100%',
    borderRadius: MINI_CARD_RADIUS,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  miniCardInner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniCardNeutral: {
    backgroundColor: ZHANEKO_DARK_PALETTE.surface,
    borderColor: `${ZHANEKO_DARK_PALETTE.border}AA`,
  },
  miniCardMint: {
    backgroundColor: ZHANEKO_DARK_PALETTE.successBg,
    borderColor: `${ZHANEKO_DARK_PALETTE.mint}33`,
  },
  miniCardBalance: {
    backgroundColor: ZHANEKO_DARK_PALETTE.warningBg,
    borderColor: `${ZHANEKO_DARK_PALETTE.warning}33`,
  },
  miniCardPressed: {
    opacity: 0.82,
  },
  miniCardIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${ZHANEKO_DARK_PALETTE.white}08`,
    flexShrink: 0,
  },
  miniCardText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  miniCardLabel: {
    color: ZhanekoColors.textMutedLight,
    fontFamily: interFont('400'),
    fontSize: 11,
    lineHeight: 14,
  },
  miniCardValue: {
    color: ZhanekoColors.text,
    fontFamily: interFont('600'),
    fontSize: 12,
    lineHeight: 15,
  },
  labelSkeleton: {
    width: 148,
    height: 14,
    borderRadius: 999,
    backgroundColor: ZhanekoColors.grayOverlay,
  },
  amountSkeleton: {
    width: 132,
    height: 34,
    borderRadius: 12,
    backgroundColor: ZhanekoColors.grayOverlayStrong,
  },
  subAmountSkeleton: {
    width: 112,
    height: 12,
    borderRadius: 999,
    backgroundColor: ZhanekoColors.grayOverlay,
  },
  miniCardSkeleton: {
    height: 56,
  },
});
