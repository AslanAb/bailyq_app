import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { Dimensions, Platform, ScrollView, type ViewStyle } from 'react-native';
import { PieChart } from 'react-native-gifted-charts';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  AnalyticsObligationRow,
  DailySeriesPoint,
  ExpenseDonutItem,
  ExpensePeriodComparisonItem,
  ReportingPeriodListItem,
} from '@/src/features/analytics/analytics.types';
import { OBLIGATION_COLOR } from '@/src/features/analytics/analytics.utils';
import { ChartSection, LabeledPeriodSelector } from '@/src/features/analytics/components/analytics-ui';
import {
  defaultObligationTypeIcon,
  resolveExpenseCategoryIcon,
} from '@/src/features/expenses/expenses-category-ui';
import { formatCurrency } from '@/src/lib/formatters';
import { ZhanekoColors } from '@/src/theme/colors';
import { ZHANEKO_PALETTE } from '@/src/theme/themes';

const VIEWPORT_WIDTH = Dimensions.get('window').width - 88;
const POINT_SPACING = 28;
const Y_AXIS_WIDTH = 46;
const DONUT_RADIUS = 118;
const DONUT_INNER_RADIUS = 82;
const ANALYTICS_EXPENSE_LIST_VISIBLE_COUNT = 5;
const PREVIOUS_PERIOD_BAR_COLOR = ZhanekoColors.textMutedLight;
const CURRENT_PERIOD_BAR_COLOR = ZhanekoColors.expense;

function resolveExpenseItemIcon(item: { color: string; icon: string | null; isObligation: boolean }) {
  if (item.isObligation) {
    return defaultObligationTypeIcon;
  }

  return resolveExpenseCategoryIcon({
    color: item.color,
    icon: item.icon,
  });
}

function resolveDonutItemIcon(item: ExpenseDonutItem) {
  return resolveExpenseItemIcon(item);
}

function ComparisonAmountBar({
  amount,
  color,
  label,
  maxAmount,
}: {
  amount: number;
  color: string;
  label: string;
  maxAmount: number;
}) {
  const widthPercent =
    maxAmount > 0 ? Math.max((amount / maxAmount) * 100, amount > 0 ? 6 : 0) : 0;

  return (
    <Box>
      <Box className="mb-1 flex-row items-center justify-between">
        <Text className="text-xs text-typography-500">{label}</Text>
        <Text className="text-xs font-medium text-typography-900">{formatCurrency(amount)}</Text>
      </Box>
      <Box className="h-2.5 overflow-hidden rounded-full bg-background-100">
        <Box
          className="h-full rounded-full"
          style={{
            width: `${Math.min(widthPercent, 100)}%`,
            backgroundColor: color,
          }}
        />
      </Box>
    </Box>
  );
}

export function ExpensePeriodComparisonChart({
  basePeriodId,
  comparePeriodId,
  comparePeriodTitle,
  basePeriodTitle,
  isLoading,
  items,
  onBasePeriodSelect,
  onComparePeriodSelect,
  periods,
}: {
  basePeriodId: string | null;
  comparePeriodId: string | null;
  comparePeriodTitle?: string | null;
  basePeriodTitle?: string | null;
  isLoading?: boolean;
  items?: ExpensePeriodComparisonItem[];
  onBasePeriodSelect: (periodId: string) => void;
  onComparePeriodSelect: (periodId: string) => void;
  periods: ReportingPeriodListItem[];
}) {
  const safeItems = items ?? [];
  const baseLabel = basePeriodTitle ?? 'Первый период';
  const compareLabel = comparePeriodTitle ?? 'Второй период';
  const periodsAreSame = !!basePeriodId && !!comparePeriodId && basePeriodId === comparePeriodId;
  const [isListExpanded, setIsListExpanded] = useState(false);
  const hiddenItemsCount = Math.max(0, safeItems.length - ANALYTICS_EXPENSE_LIST_VISIBLE_COUNT);
  const visibleItems = isListExpanded
    ? safeItems
    : safeItems.slice(0, ANALYTICS_EXPENSE_LIST_VISIBLE_COUNT);
  const itemsKey = `${basePeriodId ?? ''}|${comparePeriodId ?? ''}|${safeItems.map((item) => item.id).join('|')}`;

  useEffect(() => {
    setIsListExpanded(false);
  }, [itemsKey]);

  return (
    <ChartSection
      title="Сравнение периодов"
      subtitle="Выберите два отчётных периода для сравнения расходов"
    >
      <VStack space="md">
        <LabeledPeriodSelector
          label="Первый период (серый)"
          onSelect={onBasePeriodSelect}
          periods={periods}
          selectedPeriodId={basePeriodId}
          selectedBackgroundColor={ZhanekoColors.grayOverlayStrong}
          selectedBorderColor={ZhanekoColors.textMutedLight}
          selectedTextColor={ZhanekoColors.text}
        />
        <LabeledPeriodSelector
          label="Второй период (красный)"
          onSelect={onComparePeriodSelect}
          periods={periods}
          selectedPeriodId={comparePeriodId}
          selectedBackgroundColor={`${ZhanekoColors.expense}26`}
          selectedBorderColor={ZhanekoColors.expense}
          selectedTextColor={ZhanekoColors.expense}
        />

        {isLoading ? (
          <Text className="text-sm text-typography-500">Загружаем сравнение...</Text>
        ) : periodsAreSame ? (
          <EmptyChartState message="Выберите два разных отчётных периода." />
        ) : !basePeriodId || !comparePeriodId ? (
          <EmptyChartState message="Выберите оба периода для сравнения." />
        ) : !safeItems.length ? (
          <EmptyChartState message="Нет расходов для сравнения между выбранными периодами." />
        ) : (
          <>
            <Box className="flex-row flex-wrap gap-4">
              <Box className="flex-row items-center">
                <Box
                  className="mr-2 h-3 w-3 rounded-full"
                  style={{ backgroundColor: PREVIOUS_PERIOD_BAR_COLOR }}
                />
                <Text className="text-xs text-typography-500">{baseLabel}</Text>
              </Box>
              <Box className="flex-row items-center">
                <Box
                  className="mr-2 h-3 w-3 rounded-full"
                  style={{ backgroundColor: CURRENT_PERIOD_BAR_COLOR }}
                />
                <Text className="text-xs text-typography-500">{compareLabel}</Text>
              </Box>
            </Box>

            <VStack space="sm">
              {visibleItems.map((item) => {
                const iconName = resolveExpenseItemIcon(item);
                const diff = item.currentAmount - item.previousAmount;
                const diffColor =
                  diff > 0
                    ? ZhanekoColors.expense
                    : diff < 0
                      ? ZhanekoColors.income
                      : ZhanekoColors.textMuted;

                return (
                  <Box
                    key={item.id}
                    className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-3"
                  >
                    <Box className="mb-3 flex-row items-center">
                      <Box
                        className="mr-3 h-10 w-10 items-center justify-center rounded-full"
                        style={{ backgroundColor: item.color }}
                      >
                        <Feather name={iconName} size={16} color={ZHANEKO_PALETTE.white} />
                      </Box>
                      <VStack space="xs" className="flex-1">
                        <Text className="text-sm font-medium text-typography-900">{item.title}</Text>
                        <Text className="text-xs text-typography-500">
                          {item.isObligation ? 'Обязательный платёж' : 'Категория'}
                        </Text>
                      </VStack>
                      {diff !== 0 ? (
                        <Text className="text-xs font-medium" style={{ color: diffColor }}>
                          {diff > 0 ? '+' : '−'}
                          {formatCurrency(Math.abs(diff))}
                        </Text>
                      ) : null}
                    </Box>

                    <VStack space="sm">
                      <ComparisonAmountBar
                        amount={item.previousAmount}
                        color={PREVIOUS_PERIOD_BAR_COLOR}
                        label={baseLabel}
                        maxAmount={item.maxAmount}
                      />
                      <ComparisonAmountBar
                        amount={item.currentAmount}
                        color={item.isObligation ? OBLIGATION_COLOR : CURRENT_PERIOD_BAR_COLOR}
                        label={compareLabel}
                        maxAmount={item.maxAmount}
                      />
                    </VStack>
                  </Box>
                );
              })}

              {hiddenItemsCount > 0 ? (
                <Button
                  size="md"
                  variant="outline"
                  action="secondary"
                  onPress={() => {
                    setIsListExpanded((current) => !current);
                  }}
                >
                  <ButtonText>
                    {isListExpanded ? 'Скрыть' : `Показать ещё ${hiddenItemsCount}`}
                  </ButtonText>
                </Button>
              ) : null}
            </VStack>
          </>
        )}
      </VStack>
    </ChartSection>
  );
}

function WebExpenseDonut({
  items,
  totalExpenses,
}: {
  items: ExpenseDonutItem[];
  totalExpenses: number;
}) {
  let cursor = 0;
  const gradientStops = items.map((item) => {
    const start = cursor;
    const end = cursor + (item.amount / totalExpenses) * 360;
    cursor = end;
    return `${item.color} ${start}deg ${end}deg`;
  });

  const donutSize = DONUT_RADIUS * 2;
  const donutStyle: ViewStyle = {
    width: donutSize,
    height: donutSize,
    borderRadius: DONUT_RADIUS,
  };

  if (Platform.OS === 'web') {
    (donutStyle as ViewStyle & { background?: string }).background =
      `conic-gradient(${gradientStops.join(', ')})`;
  }

  return (
    <Box className="items-center py-2">
      <Box className="items-center justify-center" style={donutStyle}>
        <Box
          className="items-center justify-center rounded-full bg-background-50"
          style={{
            width: DONUT_INNER_RADIUS * 2,
            height: DONUT_INNER_RADIUS * 2,
          }}
        >
          <VStack space="xs" className="items-center px-3">
            <Text className="text-center text-xs text-typography-500">Всего расходов</Text>
            <Text className="text-center text-xl font-semibold text-typography-900">
              {formatCurrency(totalExpenses)}
            </Text>
          </VStack>
        </Box>
      </Box>
    </Box>
  );
}

export function ExpenseDonutChart({
  items,
  totalExpenses,
}: {
  items?: ExpenseDonutItem[];
  totalExpenses?: number;
}) {
  const safeItems = items ?? [];
  const safeTotal = totalExpenses ?? 0;
  const [isListExpanded, setIsListExpanded] = useState(false);
  const hiddenItemsCount = Math.max(0, safeItems.length - ANALYTICS_EXPENSE_LIST_VISIBLE_COUNT);
  const visibleItems = isListExpanded
    ? safeItems
    : safeItems.slice(0, ANALYTICS_EXPENSE_LIST_VISIBLE_COUNT);
  const itemsKey = safeItems.map((item) => item.id).join('|');

  useEffect(() => {
    setIsListExpanded(false);
  }, [itemsKey]);

  if (!safeItems.length || safeTotal <= 0) {
    return (
      <ChartSection
        title="Структура расходов"
        subtitle="Обязательные и обычные расходы за отчётный период"
      >
        <EmptyChartState message="Расходов в этом периоде пока нет." />
      </ChartSection>
    );
  }

  const pieData = safeItems.map((item) => ({
    value: item.amount,
    color: item.color,
  }));

  return (
    <ChartSection
      title="Структура расходов"
      subtitle="Обычные расходы, обязательные платежи, копилка и цели «Накопить на» за отчётный период"
    >
      <VStack space="md">
        <Box className="items-center py-2">
          {Platform.OS === 'web' ? (
            <WebExpenseDonut items={safeItems} totalExpenses={safeTotal} />
          ) : (
            <PieChart
              data={pieData}
              donut
              radius={DONUT_RADIUS}
              innerRadius={DONUT_INNER_RADIUS}
              innerCircleColor={ZhanekoColors.surface}
              strokeColor={ZhanekoColors.surface}
              strokeWidth={3}
              showText={false}
              showValuesAsLabels={false}
              centerLabelComponent={() => (
                <VStack space="xs" className="items-center px-3">
                  <Text className="text-center text-xs text-typography-500">Всего расходов</Text>
                  <Text className="text-center text-xl font-semibold text-typography-900">
                    {formatCurrency(safeTotal)}
                  </Text>
                </VStack>
              )}
            />
          )}
        </Box>

        <VStack space="sm">
          {visibleItems.map((item) => {
            const iconName = resolveDonutItemIcon(item);

            return (
              <Box
                key={item.id}
                className="flex-row items-center rounded-2xl border border-outline-200 bg-background-50 px-4 py-3"
              >
                <Box
                  className="mr-3 h-11 w-11 items-center justify-center rounded-full"
                  style={{ backgroundColor: item.color }}
                >
                  <Feather name={iconName} size={18} color={ZHANEKO_PALETTE.white} />
                </Box>

                <Text className="flex-1 pr-3 text-sm text-typography-900">{item.title}</Text>

                <VStack space="xs" className="items-end">
                  <Text className="text-base font-semibold text-typography-900">
                    {item.percentage}%
                  </Text>
                  <Text className="text-sm text-error-600">{formatCurrency(item.amount)}</Text>
                </VStack>
              </Box>
            );
          })}

          {hiddenItemsCount > 0 ? (
            <Button
              size="md"
              variant="outline"
              action="secondary"
              onPress={() => {
                setIsListExpanded((current) => !current);
              }}
            >
              <ButtonText>
                {isListExpanded
                  ? 'Скрыть'
                  : `Показать ещё ${hiddenItemsCount}`}
              </ButtonText>
            </Button>
          ) : null}
        </VStack>
      </VStack>
    </ChartSection>
  );
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-0 px-4 py-6">
      <Text className="text-center text-sm text-typography-500">{message}</Text>
    </Box>
  );
}

type LineChartPoint = {
  value: number;
  label: string;
};

function buildLineChartData(series: DailySeriesPoint[], getValue: (point: DailySeriesPoint) => number) {
  const labelStep = Math.max(1, Math.ceil(series.length / 8));

  return series.map((item, index) => ({
    value: getValue(item),
    label:
      index === 0 || index === series.length - 1 || index % labelStep === 0 ? item.label : '',
  }));
}

function buildCurvedLinePath(points: Array<{ x: number; y: number }>) {
  if (!points.length) {
    return '';
  }

  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y}`;
  }

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const controlX = (previous.x + current.x) / 2;

    path += ` C ${controlX} ${previous.y}, ${controlX} ${current.y}, ${current.x} ${current.y}`;
  }

  return path;
}

function WebPeriodLineChart({
  color,
  data,
  maxValue,
}: {
  color: string;
  data: LineChartPoint[];
  maxValue: number;
}) {
  const chartHeight = 180;
  const plotTop = 12;
  const plotBottom = chartHeight - 28;
  const plotHeight = plotBottom - plotTop;
  const initialSpacing = 12;
  const endSpacing = 12;
  const chartWidth = Math.max(
    VIEWPORT_WIDTH,
    initialSpacing + endSpacing + POINT_SPACING * Math.max(data.length - 1, 1)
  );
  const safeMaxValue = Math.max(maxValue, 1);
  const yTicks = [safeMaxValue, safeMaxValue / 2, 0];

  const points = data.map((item, index) => ({
    x: initialSpacing + index * POINT_SPACING,
    y: plotTop + (1 - item.value / safeMaxValue) * plotHeight,
    label: item.label,
  }));

  const linePath = buildCurvedLinePath(points);

  return (
    <Box className="flex-row">
      <Box style={{ width: Y_AXIS_WIDTH, height: chartHeight }}>
        {yTicks.map((tick) => {
          const y = plotTop + (1 - tick / safeMaxValue) * plotHeight;

          return (
            <Text
              key={tick}
              className="absolute text-[9px] text-typography-500"
              style={{
                top: y - 6,
                right: 6,
              }}
            >
              {Math.round(tick).toLocaleString('ru-RU')}
            </Text>
          );
        })}
      </Box>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-1">
        <Svg width={chartWidth} height={chartHeight}>
          {points.map((point, index) =>
            point.label ? (
              <SvgText
                key={`${point.label}-${index}`}
                x={point.x}
                y={chartHeight - 8}
                fontSize={9}
                fill={ZhanekoColors.textMuted}
                textAnchor="middle"
              >
                {point.label}
              </SvgText>
            ) : null
          )}

          {linePath ? <Path d={linePath} stroke={color} strokeWidth={2} fill="none" /> : null}

          {points.map((point, index) => (
            <Circle key={`point-${index}`} cx={point.x} cy={point.y} r={3} fill={color} />
          ))}
        </Svg>
      </ScrollView>
    </Box>
  );
}

function NativePeriodLineChart({
  color,
  data,
  maxValue,
}: {
  color: string;
  data: LineChartPoint[];
  maxValue: number;
}) {
  const { LineChart } = require('react-native-gifted-charts') as typeof import('react-native-gifted-charts');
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
        yAxisTextStyle={{ color: ZhanekoColors.textMuted, fontSize: 9 }}
        xAxisLabelTextStyle={{ color: ZhanekoColors.textMuted, fontSize: 9 }}
      />
    </ScrollView>
  );
}

function PeriodLineChart({
  color,
  data,
  maxValue,
}: {
  color: string;
  data: LineChartPoint[];
  maxValue: number;
}) {
  if (Platform.OS === 'web') {
    return <WebPeriodLineChart color={color} data={data} maxValue={maxValue} />;
  }

  return <NativePeriodLineChart color={color} data={data} maxValue={maxValue} />;
}

export function DailyExpensesChart({
  piggyBankDepositsTotal = 0,
  piggyBankWithdrawalsTotal = 0,
  savingsGoalsDepositsTotal = 0,
  savingsGoalsWithdrawalsTotal = 0,
  series,
}: {
  piggyBankDepositsTotal?: number;
  piggyBankWithdrawalsTotal?: number;
  savingsGoalsDepositsTotal?: number;
  savingsGoalsWithdrawalsTotal?: number;
  series: DailySeriesPoint[];
}) {
  if (!series.length) {
    return (
      <ChartSection title="Траты по дням">
        <EmptyChartState message="Нет данных по дням." />
      </ChartSection>
    );
  }

  const data = buildLineChartData(series, (item) => item.expenseTotal);
  const maxValue = Math.max(...data.map((item) => item.value), 1) * 1.15;
  const piggyBankNetExpenseTotal = piggyBankDepositsTotal - piggyBankWithdrawalsTotal;
  const savingsGoalsNetExpenseTotal = savingsGoalsDepositsTotal - savingsGoalsWithdrawalsTotal;
  const allocationParts: string[] = [];

  if (piggyBankNetExpenseTotal > 0) {
    allocationParts.push(`${formatCurrency(piggyBankNetExpenseTotal)} в копилку`);
  } else if (piggyBankDepositsTotal > 0 || piggyBankWithdrawalsTotal > 0) {
    allocationParts.push(
      `копилка: +${formatCurrency(piggyBankDepositsTotal)} / -${formatCurrency(piggyBankWithdrawalsTotal)}`
    );
  }

  if (savingsGoalsNetExpenseTotal > 0) {
    allocationParts.push(`${formatCurrency(savingsGoalsNetExpenseTotal)} в «Накопить на»`);
  } else if (savingsGoalsDepositsTotal > 0 || savingsGoalsWithdrawalsTotal > 0) {
    allocationParts.push(
      `«Накопить на»: +${formatCurrency(savingsGoalsDepositsTotal)} / -${formatCurrency(savingsGoalsWithdrawalsTotal)}`
    );
  }

  const subtitle =
    allocationParts.length > 0
      ? `Включая ${allocationParts.join(' и ')} за отчётный период`
      : 'Все дни отчётного периода до следующего ОП';

  return (
    <ChartSection title="Траты по дням" subtitle={subtitle}>
      <PeriodLineChart color={ZhanekoColors.expense} data={data} maxValue={maxValue} />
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
      <PeriodLineChart color={ZhanekoColors.income} data={data} maxValue={maxValue + range * 0.1} />
    </ChartSection>
  );
}

export function ObligationsChart({ obligations }: { obligations: AnalyticsObligationRow[] }) {
  const items = obligations.filter((item) => item.plannedAmount > 0 || item.paidAmount > 0);
  const [isListExpanded, setIsListExpanded] = useState(false);
  const hiddenItemsCount = Math.max(0, items.length - ANALYTICS_EXPENSE_LIST_VISIBLE_COUNT);
  const visibleItems = isListExpanded
    ? items
    : items.slice(0, ANALYTICS_EXPENSE_LIST_VISIBLE_COUNT);
  const itemsKey = items.map((item) => item.id).join('|');

  useEffect(() => {
    setIsListExpanded(false);
  }, [itemsKey]);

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
        {visibleItems.map((item) => {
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

        {hiddenItemsCount > 0 ? (
          <Button
            size="md"
            variant="outline"
            action="secondary"
            onPress={() => {
              setIsListExpanded((current) => !current);
            }}
          >
            <ButtonText>
              {isListExpanded ? 'Скрыть' : `Показать ещё ${hiddenItemsCount}`}
            </ButtonText>
          </Button>
        ) : null}
      </VStack>
    </ChartSection>
  );
}
