import { Dimensions, ScrollView } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { AnalyticsObligationRow, DailySeriesPoint, WhereMoneyWentItem } from '@/src/features/analytics/analytics.types';
import { OBLIGATION_COLOR } from '@/src/features/analytics/analytics.utils';
import { ChartSection } from '@/src/features/analytics/components/analytics-ui';
import { formatCurrency } from '@/src/lib/formatters';

const VIEWPORT_WIDTH = Dimensions.get('window').width - 88;
const POINT_SPACING = 28;
const Y_AXIS_WIDTH = 46;

function EmptyChartState({ message }: { message: string }) {
  return (
    <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-0 px-4 py-6">
      <Text className="text-center text-sm text-typography-500">{message}</Text>
    </Box>
  );
}

function buildLineChartData(series: DailySeriesPoint[], getValue: (point: DailySeriesPoint) => number) {
  const labelStep = Math.max(1, Math.ceil(series.length / 8));

  return series.map((item, index) => ({
    value: getValue(item),
    label:
      index === 0 || index === series.length - 1 || index % labelStep === 0 ? item.label : '',
  }));
}

function PeriodLineChart({
  color,
  data,
  maxValue,
}: {
  color: string;
  data: ReturnType<typeof buildLineChartData>;
  maxValue: number;
}) {
  const chartWidth = Math.max(VIEWPORT_WIDTH, POINT_SPACING * Math.max(data.length - 1, 1) + 24);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <LineChart
        data={data}
        color={color}
        thickness={2}
        hideRules
        curved
        width={chartWidth}
        height={180}
        spacing={POINT_SPACING}
        initialSpacing={12}
        endSpacing={12}
        yAxisLabelWidth={Y_AXIS_WIDTH}
        maxValue={maxValue}
        yAxisTextStyle={{ color: '#6b7280', fontSize: 9 }}
        xAxisLabelTextStyle={{ color: '#6b7280', fontSize: 9 }}
      />
    </ScrollView>
  );
}

export function DailyExpensesChart({ series }: { series: DailySeriesPoint[] }) {
  if (!series.length) {
    return (
      <ChartSection title="Траты по дням">
        <EmptyChartState message="Нет данных по дням." />
      </ChartSection>
    );
  }

  const data = buildLineChartData(series, (item) => item.expenseTotal);
  const maxValue = Math.max(...data.map((item) => item.value), 1) * 1.15;

  return (
    <ChartSection
      title="Траты по дням"
      subtitle="Все дни отчётного периода до следующего ОП"
    >
      <PeriodLineChart color="#dc2626" data={data} maxValue={maxValue} />
    </ChartSection>
  );
}

export function CumulativeBalanceChart({ series }: { series: DailySeriesPoint[] }) {
  if (!series.length) {
    return (
      <ChartSection title="Накопительный баланс">
        <EmptyChartState message="Нет данных для графика." />
      </ChartSection>
    );
  }

  const data = buildLineChartData(series, (item) => item.cumulativeBalance);
  const values = data.map((item) => item.value);
  const maxValue = Math.max(...values, 1);
  const minValue = Math.min(...values, 0);
  const range = Math.max(maxValue - minValue, 1);

  return (
    <ChartSection
      title="Накопительный баланс"
      subtitle="Все дни отчётного периода до следующего ОП"
    >
      <PeriodLineChart color="#2563eb" data={data} maxValue={maxValue + range * 0.1} />
    </ChartSection>
  );
}

export function WhereMoneyWentChart({ items }: { items: WhereMoneyWentItem[] }) {
  if (!items.length) {
    return (
      <ChartSection title="Куда ушли деньги" subtitle="Все обычные расходы по категориям, без обязательных платежей">
        <EmptyChartState message="Расходов в этом периоде пока нет." />
      </ChartSection>
    );
  }

  return (
    <ChartSection title="Куда ушли деньги" subtitle="Все обычные расходы по категориям, без обязательных платежей">
      <VStack space="sm">
        {items.map((item) => (
          <Box key={item.title}>
            <Box className="mb-1 flex-row items-center justify-between">
              <Text className="flex-1 pr-3 text-sm text-typography-900">{item.title}</Text>
              <Text className="text-sm font-medium text-typography-900">
                {formatCurrency(item.amount)} · {item.percentage}%
              </Text>
            </Box>
            <Box className="h-3 overflow-hidden rounded-full bg-background-100">
              <Box
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(item.percentage, 100)}%`,
                  backgroundColor: item.color,
                }}
              />
            </Box>
          </Box>
        ))}
      </VStack>
    </ChartSection>
  );
}

export function ObligationsChart({ obligations }: { obligations: AnalyticsObligationRow[] }) {
  const items = obligations.filter((item) => item.plannedAmount > 0 || item.paidAmount > 0);

  if (!items.length) {
    return (
      <ChartSection title="Обязательные платежи" subtitle="План vs факт">
        <EmptyChartState message="Нет обязательных платежей с планом на этот период." />
      </ChartSection>
    );
  }

  const totalPlanned = items.reduce((sum, item) => sum + item.plannedAmount, 0);

  return (
    <ChartSection title="Обязательные платежи" subtitle="Доля каждой нагрузки от общего плана">
      <VStack space="sm">
        {items.map((item) => {
          const sharePercentage =
            totalPlanned > 0
              ? Math.round((item.plannedAmount / totalPlanned) * 1000) / 10
              : 0;
          const paidPercentage =
            item.plannedAmount > 0
              ? Math.min(Math.round((item.paidAmount / item.plannedAmount) * 1000) / 10, 100)
              : 0;

          return (
            <Box key={item.id}>
              <Box className="mb-1 flex-row items-center justify-between">
                <Text className="flex-1 pr-3 text-sm text-typography-900">{item.name}</Text>
                <Text className="text-sm font-medium text-typography-900">{sharePercentage}%</Text>
              </Box>
              <Box className="mb-1 h-3 overflow-hidden rounded-full bg-background-100">
                <Box
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(sharePercentage, 100)}%`,
                    backgroundColor: OBLIGATION_COLOR,
                  }}
                />
              </Box>
              <Text className="text-xs text-typography-500">
                Оплачено {formatCurrency(item.paidAmount)} из {formatCurrency(item.plannedAmount)} (
                {paidPercentage}%)
              </Text>
            </Box>
          );
        })}
      </VStack>
    </ChartSection>
  );
}
