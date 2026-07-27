import Feather from '@expo/vector-icons/Feather';
import { type ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import {
  formatBalanceFormula,
  getBalanceBreakdown,
  type BalanceBreakdownLine,
} from '@/src/features/home/balance-breakdown.utils';
import { HomeDashboard } from '@/src/features/home/home.types';
import { formatCurrency } from '@/src/lib/formatters';
import { useAppTheme } from '@/src/providers/theme-provider';
import { ZhanekoColors } from '@/src/theme/colors';
import { interFont } from '@/src/theme/typography';

const LINE_ICONS: Record<BalanceBreakdownLine['key'], ComponentProps<typeof Feather>['name']> = {
  opening: 'log-in',
  income: 'trending-up',
  ordinaryExpenses: 'shopping-bag',
  obligationsPaid: 'check-square',
  piggyDeposits: 'archive',
  piggyWithdrawals: 'upload',
  savingsDeposits: 'flag',
  savingsWithdrawals: 'download',
};

function BreakdownConnector({ operator }: { operator: 'plus' | 'minus' }) {
  const styles = makeStyles();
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

function BreakdownStep({ line, showConnector }: { line: BalanceBreakdownLine; showConnector: boolean }) {
  const styles = makeStyles();
  const isPlus = line.operator === 'plus';

  return (
    <View style={styles.stepBlock}>
      {showConnector ? <BreakdownConnector operator={line.operator} /> : null}

      <View style={[styles.stepCard, isPlus ? styles.stepCardPlus : styles.stepCardMinus]}>
        <View
          style={[styles.stepIconWrap, isPlus ? styles.stepIconWrapPlus : styles.stepIconWrapMinus]}
        >
          <Feather
            name={LINE_ICONS[line.key]}
            size={15}
            color={isPlus ? ZhanekoColors.income : ZhanekoColors.warning}
          />
        </View>

        <View style={styles.stepText}>
          <Text style={styles.stepLabel}>{line.label}</Text>
          <Text style={[styles.stepAmount, isPlus ? styles.stepAmountPlus : styles.stepAmountMinus]}>
            {isPlus ? '+ ' : '− '}
            {formatCurrency(line.amount)}
          </Text>
        </View>
      </View>
    </View>
  );
}

type BalanceBreakdownModalProps = {
  data: HomeDashboard;
  onClose: () => void;
  visible: boolean;
};

export function BalanceBreakdownModal({ data, onClose, visible }: BalanceBreakdownModalProps) {
  const { colors } = useAppTheme();
  const styles = makeStyles();
  const breakdown = getBalanceBreakdown(data);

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
                <Text style={styles.title}>Как считается «Баланс»</Text>
                <Text style={styles.subtitle}>
                  Все деньги в текущем отчётном периоде: остаток, доходы и операции.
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
                  <Feather name="pie-chart" size={16} color={ZhanekoColors.warning} />
                </View>
                <View style={styles.resultText}>
                  <Text style={styles.resultLabel}>Баланс</Text>
                  <Text style={styles.resultAmount}>{formatCurrency(breakdown.currentBalance)}</Text>
                </View>
              </View>

              <Text style={styles.formulaText}>{formatBalanceFormula(breakdown)}</Text>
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
    stepAmount: {
      fontFamily: interFont('600'),
      fontSize: 15,
      lineHeight: 20,
    },
    stepAmountPlus: {
      color: ZhanekoColors.income,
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
      backgroundColor: `${ZhanekoColors.warning}88`,
    },
    resultCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 14,
      backgroundColor: `${ZhanekoColors.warning}1A`,
      borderWidth: 1,
      borderColor: `${ZhanekoColors.warning}55`,
    },
    resultIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: `${ZhanekoColors.warning}22`,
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
      color: ZhanekoColors.text,
      fontFamily: interFont('700'),
      fontSize: 24,
      lineHeight: 28,
      letterSpacing: -0.3,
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
