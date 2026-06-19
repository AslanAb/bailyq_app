import { type ReactNode } from 'react';
import { Pressable, ScrollView } from 'react-native';

import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  ReportingPeriodListItem,
} from '@/src/features/analytics/analytics.types';
import { formatReportingPeriodStartLabel } from '@/src/features/reporting-period/reporting-period.repository';
import { ZhanekoColors } from '@/src/theme/colors';

export function PeriodSelector({
  onSelect,
  periods,
  selectedPeriodId,
  selectedBackgroundColor = ZhanekoColors.segmentSelectedBg,
  selectedBorderColor = ZhanekoColors.text,
  selectedTextColor = ZhanekoColors.text,
}: {
  onSelect: (periodId: string) => void;
  periods: ReportingPeriodListItem[];
  selectedPeriodId: string | null;
  selectedBackgroundColor?: string;
  selectedBorderColor?: string;
  selectedTextColor?: string;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
    >
      {periods.map((period) => {
        const isSelected = period.id === selectedPeriodId;
        const isActive = period.status === 'active';

        return (
          <Pressable
            key={period.id}
            onPress={() => onSelect(period.id)}
            className="rounded-2xl border px-4 py-3"
            style={{
              borderColor: isSelected ? selectedBorderColor : ZhanekoColors.inputBorder,
              backgroundColor: isSelected ? selectedBackgroundColor : 'transparent',
            }}
          >
            <Text
              className="text-sm font-medium"
              style={{ color: isSelected ? selectedTextColor : ZhanekoColors.text }}
            >
              {isActive ? 'Текущий ОП' : period.title}
            </Text>
            <Text className="text-xs text-typography-500">
              с {formatReportingPeriodStartLabel(period.startDate)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function LabeledPeriodSelector({
  label,
  onSelect,
  periods,
  selectedPeriodId,
  selectedBackgroundColor,
  selectedBorderColor,
  selectedTextColor,
}: {
  label: string;
  onSelect: (periodId: string) => void;
  periods: ReportingPeriodListItem[];
  selectedPeriodId: string | null;
  selectedBackgroundColor?: string;
  selectedBorderColor?: string;
  selectedTextColor?: string;
}) {
  return (
    <VStack space="xs">
      <Text className="text-xs font-medium text-typography-500">{label}</Text>
      <PeriodSelector
        onSelect={onSelect}
        periods={periods}
        selectedPeriodId={selectedPeriodId}
        selectedBackgroundColor={selectedBackgroundColor}
        selectedBorderColor={selectedBorderColor}
        selectedTextColor={selectedTextColor}
      />
    </VStack>
  );
}

export function ChartSection({
  children,
  subtitle,
  title,
}: {
  children: ReactNode;
  subtitle?: string;
  title: string;
}) {
  return (
    <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
      <Box className="mb-4">
        <Text className="text-base font-semibold text-typography-900">{title}</Text>
        {subtitle ? <Text className="mt-1 text-sm text-typography-500">{subtitle}</Text> : null}
      </Box>
      {children}
    </Box>
  );
}

export function LegendRow({
  color,
  percentage,
  title,
  value,
}: {
  color: string;
  percentage?: number;
  title: string;
  value: string;
}) {
  return (
    <Box className="flex-row items-center py-2">
      <Box className="mr-3 h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
      <Text className="flex-1 text-sm text-typography-900">{title}</Text>
      <Text className="text-sm font-medium text-typography-900">{value}</Text>
      {percentage !== undefined ? (
        <Text className="ml-2 text-xs text-typography-500">{percentage}%</Text>
      ) : null}
    </Box>
  );
}
