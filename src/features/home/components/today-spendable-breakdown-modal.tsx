import Feather from '@expo/vector-icons/Feather';
import { type ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import {
  formatTodaySpendableFormula,
  getTodaySpendableBreakdown,
  type TodaySpendableBreakdownLine,
} from '@/src/features/home/today-spendable-breakdown.utils';
import { HomeDashboard } from '@/src/features/home/home.types';
import { formatCurrency } from '@/src/lib/formatters';
import { useAppTheme } from '@/src/providers/theme-provider';
import { ZhanekoColors } from '@/src/theme/colors';
import { interFont } from '@/src/theme/typography';

const LINE_ICONS: Record<
  TodaySpendableBreakdownLine['key'],
  ComponentProps<typeof Feather>['name']
> = {
  freeMoney: 'credit-card',
  todayExpensesAdd: 'shopping-bag',
  startOfDay: 'sunrise',
  dailyLimit: 'calendar',
  todayExpensesSub: 'shopping-bag',
};

function BreakdownConnector({ operator }: { operator: TodaySpendableBreakdownLine['operator'] }) {
  const styles = makeStyles();

  if (operator === 'base' || operator === 'subtotal' || operator === 'divide') {
    return null;
  }

  const isPlus = operator === 'plus';

  return (
    <View style={styles.connectorRow}>
      <View
        style={[
          styles.connectorLine,
          isPlus ? styles.connectorLinePlus : styles.connectorLineMinus,
        ]}
      />
      <View
        style={[
          styles.connectorBadge,
          isPlus ? styles.connectorBadgePlus : styles.connectorBadgeMinus,
        ]}
      >
        <Feather
          name={isPlus ? 'plus' : 'minus'}
          size={12}
          color={isPlus ? ZhanekoColors.income : ZhanekoColors.warning}
        />
      </View>
    </View>
  );
}

function BreakdownStep({
  line,
  showConnector,
}: {
  line: TodaySpendableBreakdownLine;
  showConnector: boolean;
}) {
  const styles = makeStyles();
  const isPlus = line.operator === 'plus' || line.operator === 'base' || line.operator === 'subtotal';
  const isDivide = line.operator === 'divide';

  return (
    <View style={styles.stepBlock}>
      {showConnector ? <BreakdownConnector operator={line.operator} /> : null}

      <View
        style={[
          styles.stepCard,
          isDivide
            ? styles.stepCardDivide
            : isPlus
              ? line.operator === 'subtotal'
                ? styles.stepCardSubtotal
                : styles.stepCardPlus
              : styles.stepCardMinus,
        ]}
      >
        <View
          style={[
            styles.stepIconWrap,
            isDivide
              ? styles.stepIconWrapDivide
              : isPlus
                ? styles.stepIconWrapPlus
                : styles.stepIconWrapMinus,
          ]}
        >
          <Feather
            name={isDivide ? 'percent' : LINE_ICONS[line.key]}
            size={15}
            color={
              isDivide
                ? ZhanekoColors.textMutedLight
                : isPlus
                  ? ZhanekoColors.income
                  : ZhanekoColors.warning
            }
          />
        </View>

        <View style={styles.stepText}>
          <Text style={styles.stepLabel}>{line.label}</Text>
          {line.detail ? <Text style={styles.stepDetail}>{line.detail}</Text> : null}
          <Text
            style={[
              styles.stepAmount,
              isDivide
                ? styles.stepAmountNeutral
                : isPlus
                  ? styles.stepAmountPlus
                  : styles.stepAmountMinus,
            ]}
          >
            {line.operator === 'minus' ? '− ' : line.operator === 'plus' ? '+ ' : ''}
            {formatCurrency(line.amount)}
          </Text>
        </View>
      </View>
    </View>
  );
}

type TodaySpendableBreakdownModalProps = {
  data: HomeDashboard;
  onClose: () => void;
  visible: boolean;
};

export function TodaySpendableBreakdownModal({
  data,
  onClose,
  visible,
}: TodaySpendableBreakdownModalProps) {
  const { colors } = useAppTheme();
  const styles = makeStyles();
  const breakdown = getTodaySpendableBreakdown(data);

  if (!visible) {
    return null;
  }

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaView
        style={[styles.overlay, { backgroundColor: colors.modalOverlay }]}
        edges={['top', 'right', 'bottom', 'left']}
      >
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable style={styles.dialog} onPress={(event) => event.stopPropagation()}>
            <View style={styles.headerRow}>
              <View style={styles.headerText}>
                <Text style={styles.title}>Как считается «Можно сегодня»</Text>
                <Text style={styles.subtitle}>
                  Дневной лимит из свободных денег до зарплаты минус траты за сегодня.
                </Text>
              </View>

              <Pressable accessibilityLabel="Закрыть" onPress={onClose} style={styles.closeButton}>
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </View>

            <View style={styles.flow}>
              {breakdown.lines.map((line, index) => (
                <BreakdownStep key={line.key} line={line} showConnector={index > 0} />
              ))}

              <View style={styles.resultConnector}>
                <View style={styles.resultLine} />
              </View>

              <View style={styles.resultCard}>
                <View style={styles.resultIconWrap}>
                  <Feather name="check-circle" size={16} color={ZhanekoColors.income} />
                </View>
                <View style={styles.resultText}>
                  <Text style={styles.resultLabel}>Можно сегодня</Text>
                  <Text style={styles.resultAmount}>{formatCurrency(breakdown.todaySpendable)}</Text>
                </View>
              </View>

              {breakdown.daysUntilNextSalary > 1 ? (
                <Text style={styles.nextDaysText}>
                  В след. дни: {formatCurrency(breakdown.nextDaysSpendable)} в день
                </Text>
              ) : null}

              {breakdown.isCappedByFreeMoney ? (
                <Text style={styles.noteText}>
                  Лимит не может быть больше текущих свободных денег.
                </Text>
              ) : null}

              <Text style={styles.formulaText}>{formatTodaySpendableFormula(breakdown)}</Text>
            </View>
          </Pressable>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = () =>
  StyleSheet.create({
    overlay: {
      flex: 1,
    },
    backdrop: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    dialog: {
      width: '100%',
      maxWidth: 380,
      borderRadius: 24,
      backgroundColor: ZhanekoColors.card,
      borderWidth: 1,
      borderColor: `${ZhanekoColors.border}AA`,
      paddingHorizontal: 18,
      paddingTop: 18,
      paddingBottom: 20,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      marginBottom: 18,
    },
    headerText: {
      flex: 1,
      gap: 6,
    },
    title: {
      color: ZhanekoColors.text,
      fontFamily: interFont('600'),
      fontSize: 18,
      lineHeight: 24,
    },
    subtitle: {
      color: ZhanekoColors.textMuted,
      fontFamily: interFont('400'),
      fontSize: 13,
      lineHeight: 18,
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: ZhanekoColors.surface,
    },
    flow: {
      gap: 0,
    },
    stepBlock: {
      gap: 0,
    },
    connectorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingLeft: 18,
      height: 22,
    },
    connectorLine: {
      width: 2,
      height: 22,
      marginRight: 10,
    },
    connectorLinePlus: {
      backgroundColor: `${ZhanekoColors.income}88`,
    },
    connectorLineMinus: {
      backgroundColor: `${ZhanekoColors.border}CC`,
    },
    connectorBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
    connectorBadgePlus: {
      backgroundColor: `${ZhanekoColors.income}1A`,
      borderColor: `${ZhanekoColors.income}44`,
    },
    connectorBadgeMinus: {
      backgroundColor: `${ZhanekoColors.warning}1A`,
      borderColor: `${ZhanekoColors.warning}44`,
    },
    stepCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderWidth: 1,
    },
    stepCardPlus: {
      backgroundColor: `${ZhanekoColors.income}1A`,
      borderColor: `${ZhanekoColors.income}33`,
    },
    stepCardSubtotal: {
      backgroundColor: ZhanekoColors.surface,
      borderColor: `${ZhanekoColors.border}88`,
    },
    stepCardDivide: {
      backgroundColor: ZhanekoColors.surface,
      borderColor: `${ZhanekoColors.border}AA`,
    },
    stepCardMinus: {
      backgroundColor: `${ZhanekoColors.warning}1A`,
      borderColor: `${ZhanekoColors.warning}33`,
    },
    stepIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepIconWrapPlus: {
      backgroundColor: `${ZhanekoColors.income}18`,
    },
    stepIconWrapDivide: {
      backgroundColor: `${ZhanekoColors.text}0D`,
    },
    stepIconWrapMinus: {
      backgroundColor: `${ZhanekoColors.warning}18`,
    },
    stepText: {
      flex: 1,
      minWidth: 0,
      gap: 2,
    },
    stepLabel: {
      color: ZhanekoColors.textMutedLight,
      fontFamily: interFont('400'),
      fontSize: 12,
      lineHeight: 16,
    },
    stepDetail: {
      color: ZhanekoColors.textMuted,
      fontFamily: interFont('400'),
      fontSize: 11,
      lineHeight: 14,
    },
    stepAmount: {
      fontFamily: interFont('600'),
      fontSize: 15,
      lineHeight: 20,
    },
    stepAmountPlus: {
      color: ZhanekoColors.income,
    },
    stepAmountNeutral: {
      color: ZhanekoColors.text,
    },
    stepAmountMinus: {
      color: ZhanekoColors.warning,
    },
    resultConnector: {
      paddingLeft: 18,
      height: 18,
    },
    resultLine: {
      width: 2,
      height: 18,
      backgroundColor: `${ZhanekoColors.income}88`,
    },
    resultCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 14,
      backgroundColor: `${ZhanekoColors.income}1A`,
      borderWidth: 1,
      borderColor: `${ZhanekoColors.income}55`,
    },
    resultIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: `${ZhanekoColors.income}22`,
    },
    resultText: {
      flex: 1,
      gap: 2,
    },
    resultLabel: {
      color: ZhanekoColors.textMutedLight,
      fontFamily: interFont('500'),
      fontSize: 12,
      lineHeight: 16,
    },
    resultAmount: {
      color: ZhanekoColors.income,
      fontFamily: interFont('700'),
      fontSize: 24,
      lineHeight: 28,
      letterSpacing: -0.3,
    },
    nextDaysText: {
      marginTop: 12,
      color: ZhanekoColors.textMutedLight,
      fontFamily: interFont('500'),
      fontSize: 13,
      lineHeight: 18,
      textAlign: 'center',
    },
    noteText: {
      marginTop: 8,
      color: ZhanekoColors.textMuted,
      fontFamily: interFont('400'),
      fontSize: 12,
      lineHeight: 17,
      textAlign: 'center',
    },
    formulaText: {
      marginTop: 14,
      color: ZhanekoColors.textMuted,
      fontFamily: interFont('400'),
      fontSize: 12,
      lineHeight: 17,
      textAlign: 'center',
    },
  });
