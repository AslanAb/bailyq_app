import Feather from '@expo/vector-icons/Feather';
import { type ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import {
  getFreeMoneyBreakdown,
  type FreeMoneyBreakdownLine,
} from '@/src/features/home/free-money-breakdown.utils';
import { HomeDashboard } from '@/src/features/home/home.types';
import { formatCurrency } from '@/src/lib/formatters';
import { useAppTheme } from '@/src/providers/theme-provider';
import { ZhanekoColors } from '@/src/theme/colors';
import { interFont } from '@/src/theme/typography';

const LINE_ICONS: Record<FreeMoneyBreakdownLine['key'], ComponentProps<typeof Feather>['name']> =
  {
    balance: 'layers',
    obligations: 'alert-circle',
    piggyBank: 'archive',
    savingsGoals: 'flag',
  };

function BreakdownConnector() {
  const styles = makeStyles();

  return (
    <View style={styles.connectorRow}>
      <View style={styles.connectorLine} />
      <View style={styles.connectorBadge}>
        <Feather name="minus" size={12} color={ZhanekoColors.warning} />
      </View>
    </View>
  );
}

function BreakdownStep({ line }: { line: FreeMoneyBreakdownLine }) {
  const styles = makeStyles();
  const isDeduction = line.operator === 'minus';

  return (
    <View style={styles.stepBlock}>
      {isDeduction ? <BreakdownConnector /> : null}

      <View style={[styles.stepCard, isDeduction ? styles.stepCardDeduction : styles.stepCardBalance]}>
        <View
          style={[
            styles.stepIconWrap,
            isDeduction ? styles.stepIconWrapDeduction : styles.stepIconWrapBalance,
          ]}
        >
          <Feather
            name={LINE_ICONS[line.key]}
            size={15}
            color={isDeduction ? ZhanekoColors.warning : ZhanekoColors.textMutedLight}
          />
        </View>

        <View style={styles.stepText}>
          <Text style={styles.stepLabel}>{line.label}</Text>
          <Text style={[styles.stepAmount, isDeduction ? styles.stepAmountDeduction : null]}>
            {isDeduction ? '− ' : ''}
            {formatCurrency(line.amount)}
          </Text>
        </View>
      </View>
    </View>
  );
}

type FreeMoneyBreakdownModalProps = {
  data: HomeDashboard;
  onClose: () => void;
  visible: boolean;
};

export function FreeMoneyBreakdownModal({ data, onClose, visible }: FreeMoneyBreakdownModalProps) {
  const { colors } = useAppTheme();
  const styles = makeStyles();
  const breakdown = getFreeMoneyBreakdown(data);

  if (!visible) {
    return null;
  }

  const [balanceLine, ...deductionLines] = breakdown.lines;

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
                <Text style={styles.title}>Как считается «Свободно»</Text>
                <Text style={styles.subtitle}>
                  Деньги, которые остаются после резерва под обязательства, копилку и цели.
                </Text>
              </View>

              <Pressable accessibilityLabel="Закрыть" onPress={onClose} style={styles.closeButton}>
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </View>

            <View style={styles.flow}>
              <BreakdownStep line={balanceLine} />

              {deductionLines.map((line) => (
                <BreakdownStep key={line.key} line={line} />
              ))}

              <View style={styles.resultConnector}>
                <View style={styles.resultLine} />
              </View>

              <View style={styles.resultCard}>
                <View style={styles.resultIconWrap}>
                  <Feather name="check-circle" size={16} color={ZhanekoColors.income} />
                </View>
                <View style={styles.resultText}>
                  <Text style={styles.resultLabel}>Свободно</Text>
                  <Text style={styles.resultAmount}>{formatCurrency(breakdown.freeMoney)}</Text>
                </View>
              </View>

              <Text style={styles.formulaText}>
                {formatCurrency(balanceLine.amount)} −{' '}
                {deductionLines.map((line) => formatCurrency(line.amount)).join(' − ')} ={' '}
                {formatCurrency(breakdown.freeMoney)}
              </Text>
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
      backgroundColor: `${ZhanekoColors.border}CC`,
      marginRight: 10,
    },
    connectorBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: `${ZhanekoColors.warning}1A`,
      borderWidth: 1,
      borderColor: `${ZhanekoColors.warning}44`,
    },
    stepCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 16,
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    stepCardBalance: {
      backgroundColor: ZhanekoColors.surface,
      borderWidth: 1,
      borderColor: `${ZhanekoColors.border}88`,
    },
    stepCardDeduction: {
      backgroundColor: `${ZhanekoColors.warning}1A`,
      borderWidth: 1,
      borderColor: `${ZhanekoColors.warning}33`,
    },
    stepIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepIconWrapBalance: {
      backgroundColor: `${ZhanekoColors.text}0D`,
    },
    stepIconWrapDeduction: {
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
      color: ZhanekoColors.text,
      fontFamily: interFont('600'),
      fontSize: 15,
      lineHeight: 20,
    },
    stepAmountDeduction: {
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
    formulaText: {
      marginTop: 14,
      color: ZhanekoColors.textMuted,
      fontFamily: interFont('400'),
      fontSize: 12,
      lineHeight: 17,
      textAlign: 'center',
    },
  });
