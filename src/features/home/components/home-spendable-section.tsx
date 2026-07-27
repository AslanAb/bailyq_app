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
  tone = 'neutral',
  icon,
  label,
  value,
  valueColor,
  onPress,
  accessibilityLabel,
}: {
  tone?: 'neutral' | 'accent' | 'balance';
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  value: string;
  valueColor?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const income = ZhanekoColors.income;
  const warning = ZhanekoColors.warning;

  const toneStyle =
    tone === 'accent'
      ? { backgroundColor: `${income}1A`, borderColor: `${income}40`, icon: income }
      : tone === 'balance'
        ? { backgroundColor: `${warning}1A`, borderColor: `${warning}40`, icon: warning }
        : {
            backgroundColor: ZhanekoColors.surface,
            borderColor: `${ZhanekoColors.border}AA`,
            icon: ZhanekoColors.textMutedLight,
          };

  const cardInner = (
    <View style={styles.miniCardInner}>
      <View style={styles.miniCardIconWrap}>
        <Feather name={icon} size={16} color={toneStyle.icon} />
      </View>
      <View style={styles.miniCardText}>
        <Text style={[styles.miniCardLabel, { color: ZhanekoColors.textMutedLight }]} numberOfLines={1}>
          {label}
        </Text>
        <Text
          style={[styles.miniCardValue, { color: valueColor ?? ZhanekoColors.text }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {value}
        </Text>
      </View>
    </View>
  );

  const cardStyle = {
    backgroundColor: toneStyle.backgroundColor,
    borderColor: toneStyle.borderColor,
  };

  return (
    <View style={styles.miniCardContainer}>
      {onPress ? (
        <Pressable
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="button"
          onPress={onPress}
          style={({ pressed }) => [pressed ? styles.pressed : null]}
        >
          <View style={[styles.miniCard, cardStyle]}>{cardInner}</View>
        </Pressable>
      ) : (
        <View style={[styles.miniCard, cardStyle]}>{cardInner}</View>
      )}
    </View>
  );
}

function SpendableCardShell({ children }: { children: ReactNode }) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: ZhanekoColors.card, borderColor: `${ZhanekoColors.border}88` },
      ]}
    >
      {children}
    </View>
  );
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
          <View style={[styles.labelSkeleton, { backgroundColor: ZhanekoColors.grayOverlay }]} />
          <View style={[styles.amountSkeleton, { backgroundColor: ZhanekoColors.grayOverlayStrong }]} />
          <View style={[styles.subAmountSkeleton, { backgroundColor: ZhanekoColors.grayOverlay }]} />
        </View>
        <View style={[styles.illustrationWrap, { backgroundColor: ZhanekoColors.grayOverlay }]} />
      </View>

      <View style={styles.miniCardsRow}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={styles.miniCardContainer}>
            <View style={[styles.miniCard, styles.miniCardSkeleton, { backgroundColor: ZhanekoColors.surface }]} />
          </View>
        ))}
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

  // Добрый ноль: когда дневной лимит исчерпан — не показываем пустой 0,
  // а мягкое «на сегодня всё» и обещание на завтра.
  const isSpent = data.todaySpendable <= 0;

  return (
    <>
      <SpendableCardShell>
        <View style={styles.heroRow}>
          <Pressable
            accessibilityLabel="Как считается сумма «Можно сегодня»"
            accessibilityRole="button"
            onPress={() => setIsTodaySpendableModalVisible(true)}
            style={({ pressed }) => [styles.heroText, pressed ? styles.pressed : null]}
          >
            <Text style={[styles.heroLabel, { color: ZhanekoColors.textMuted }]}>Можно сегодня</Text>

            {isSpent ? (
              <View style={styles.heroDoneRow}>
                <Feather name="check-circle" size={26} color={ZhanekoColors.warning} />
                <Text style={[styles.heroDone, { color: ZhanekoColors.warning }]}>
                  На сегодня всё
                </Text>
              </View>
            ) : (
              <Text style={[styles.heroAmount, { color: ZhanekoColors.income }]}>
                {formatCurrency(data.todaySpendable)}
              </Text>
            )}

            <Text style={[styles.heroSub, { color: ZhanekoColors.textMuted }]}>
              {isSpent
                ? `Завтра снова ~${formatCurrency(data.nextDaysSpendable)}`
                : `В след. дни: ${formatCurrency(data.nextDaysSpendable)}`}
            </Text>
          </Pressable>

          <DayIllustration period={timeOfDayPeriod} />
        </View>

        <View style={styles.miniCardsRow}>
          <MiniMetricCard
            tone="neutral"
            icon="calendar"
            label={todayLabel}
            value={salaryDaysLabel}
            accessibilityLabel="Изменить плановую дату зарплаты"
            onPress={() => salaryDaySheetRef.current?.present()}
          />
          <MiniMetricCard
            tone="accent"
            icon="credit-card"
            label="Свободно"
            value={formatCurrency(data.freeMoney)}
            valueColor={ZhanekoColors.income}
            accessibilityLabel="Как считается сумма «Свободно»"
            onPress={() => setIsFreeMoneyModalVisible(true)}
          />
          <MiniMetricCard
            tone="balance"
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
    borderWidth: 1,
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
  pressed: {
    opacity: 0.82,
  },
  heroLabel: {
    fontFamily: interFont('500'),
    fontSize: 13,
    lineHeight: 18,
  },
  heroAmount: {
    fontFamily: interFont('700'),
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -1,
  },
  heroDoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  heroDone: {
    fontFamily: interFont('700'),
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.3,
  },
  heroSub: {
    fontFamily: interFont('400'),
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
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
  miniCardIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  miniCardText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  miniCardLabel: {
    fontFamily: interFont('400'),
    fontSize: 11,
    lineHeight: 14,
  },
  miniCardValue: {
    fontFamily: interFont('600'),
    fontSize: 12,
    lineHeight: 15,
  },
  labelSkeleton: {
    width: 148,
    height: 14,
    borderRadius: 999,
  },
  amountSkeleton: {
    width: 140,
    height: 38,
    borderRadius: 12,
    marginTop: 4,
  },
  subAmountSkeleton: {
    width: 112,
    height: 12,
    borderRadius: 999,
    marginTop: 6,
  },
  miniCardSkeleton: {
    height: 56,
    borderWidth: 0,
  },
});
