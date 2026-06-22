import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { PeriodAnalytics } from '@/src/features/analytics/analytics.types';
import { ChartSection } from '@/src/features/analytics/components/analytics-ui';
import { formatCurrency } from '@/src/lib/formatters';
import { ZhanekoColors } from '@/src/theme/colors';

function MetricCard({
  accent,
  subtitle,
  title,
  value,
}: {
  accent?: 'error' | 'primary' | 'success';
  subtitle?: string;
  title: string;
  value: string;
}) {
  const valueColor =
    accent === 'success'
      ? ZhanekoColors.income
      : accent === 'error'
        ? ZhanekoColors.expense
        : ZhanekoColors.text;

  return (
    <Box className="flex-1 rounded-2xl border border-outline-200 bg-background-0 px-4 py-4">
      <VStack space="xs">
        <Text className="text-sm text-typography-500">{title}</Text>
        <Text className="text-lg font-semibold" style={{ color: valueColor }}>
          {value}
        </Text>
        {subtitle ? <Text className="text-xs text-typography-500">{subtitle}</Text> : null}
      </VStack>
    </Box>
  );
}

export function PeriodMovementSection({ analytics }: { analytics: PeriodAnalytics }) {
  const { dashboard } = analytics;

  const piggyBankNetExpenseTotal =
    dashboard.piggyBankDepositsTotal - dashboard.piggyBankWithdrawalsTotal;
  const savingsGoalsNetExpenseTotal =
    dashboard.savingsGoalsDepositsTotal - dashboard.savingsGoalsWithdrawalsTotal;
  const totalExpenses =
    dashboard.ordinaryExpensesTotal +
    dashboard.obligationsPaidTotal +
    piggyBankNetExpenseTotal +
    savingsGoalsNetExpenseTotal;

  return (
    <ChartSection
      title="Движение за период"
      subtitle="Доходы и расходы выбранного отчётного периода"
    >
      <VStack space="md">
        <Box className="flex-row gap-3">
          <MetricCard
            title="Доходы"
            value={`+${formatCurrency(dashboard.incomeTotal)}`}
            accent="success"
          />
          <MetricCard
            title="Общие расходы"
            value={`-${formatCurrency(totalExpenses)}`}
            accent="error"
          />
        </Box>

        <Box className="flex-row gap-3">
          <MetricCard
            title="Обычные расходы"
            value={`-${formatCurrency(dashboard.ordinaryExpensesTotal)}`}
            accent="error"
          />
          <MetricCard
            title="ОП"
            value={formatCurrency(dashboard.obligationsPaidTotal)}
            subtitle={`Осталось ${formatCurrency(dashboard.obligationsRemainingTotal)} из ${formatCurrency(dashboard.obligationsPlannedTotal)}`}
          />
        </Box>

        {piggyBankNetExpenseTotal !== 0 ? (
          <Box className="flex-row gap-3">
            <MetricCard
              title="Копилка"
              value={
                piggyBankNetExpenseTotal > 0
                  ? `-${formatCurrency(piggyBankNetExpenseTotal)}`
                  : `+${formatCurrency(Math.abs(piggyBankNetExpenseTotal))}`
              }
              subtitle={
                dashboard.piggyBankDepositsTotal || dashboard.piggyBankWithdrawalsTotal
                  ? `Положено ${formatCurrency(dashboard.piggyBankDepositsTotal)} · снято ${formatCurrency(dashboard.piggyBankWithdrawalsTotal)}`
                  : undefined
              }
            />
            <MetricCard
              title="Всего в копилке"
              value={formatCurrency(dashboard.piggyBankBalance)}
              subtitle="Накопленный остаток"
            />
          </Box>
        ) : null}

        {savingsGoalsNetExpenseTotal !== 0 ? (
          <MetricCard
            title="Накопить на"
            value={
              savingsGoalsNetExpenseTotal > 0
                ? `-${formatCurrency(savingsGoalsNetExpenseTotal)}`
                : `+${formatCurrency(Math.abs(savingsGoalsNetExpenseTotal))}`
            }
            subtitle={
              dashboard.savingsGoalsDepositsTotal || dashboard.savingsGoalsWithdrawalsTotal
                ? `Положено ${formatCurrency(dashboard.savingsGoalsDepositsTotal)} · снято ${formatCurrency(dashboard.savingsGoalsWithdrawalsTotal)}`
                : undefined
            }
          />
        ) : null}
      </VStack>
    </ChartSection>
  );
}
