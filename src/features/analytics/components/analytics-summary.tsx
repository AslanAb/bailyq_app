import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { PeriodAnalytics } from '@/src/features/analytics/analytics.types';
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

export function AnalyticsSummary({ analytics }: { analytics: PeriodAnalytics }) {
  const { dashboard } = analytics;
  const isActive = dashboard.period.status === 'active';

  return (
    <VStack space="md">
      <Box className="flex-row gap-3">
        <MetricCard
          title="Доходы"
          value={formatCurrency(dashboard.incomeTotal)}
          accent="success"
        />
        <MetricCard
          title="Расходы"
          value={formatCurrency(dashboard.totalExpenses)}
          accent="error"
        />
      </Box>

      <Box className="flex-row gap-3">
        <MetricCard
          title={isActive ? 'Баланс периода' : 'Итог периода'}
          value={formatCurrency(dashboard.currentBalance)}
          subtitle={`Входящий остаток: ${formatCurrency(dashboard.openingBalance)}`}
        />
        <MetricCard
          title="Доля сбережений"
          value={`${analytics.savingsRate}%`}
          subtitle="(доход − расход) / доход"
          accent={analytics.savingsRate >= 0 ? 'success' : 'error'}
        />
      </Box>

      <Box className="flex-row gap-3">
        <MetricCard
          title="Средний расход в день"
          value={formatCurrency(Math.round(analytics.averageDailyExpense))}
          subtitle={`За ${analytics.daysInPeriod} дн.`}
        />
        {isActive ? (
          <MetricCard
            title="Свободные деньги"
            value={formatCurrency(dashboard.freeMoney)}
            subtitle="После обязательных платежей"
            accent="primary"
          />
        ) : (
          <MetricCard
            title="Чистый результат"
            value={formatCurrency(dashboard.incomeTotal - dashboard.totalExpenses)}
            subtitle="Доход минус все расходы"
            accent={
              dashboard.incomeTotal - dashboard.totalExpenses >= 0 ? 'success' : 'error'
            }
          />
        )}
      </Box>
    </VStack>
  );
}
