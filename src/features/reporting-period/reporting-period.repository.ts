import {
  ReportingPeriod,
  StartReportingPeriodInput,
  UpdateActiveReportingPeriodStartDateInput,
} from '@/src/features/reporting-period/reporting-period.types';
import { getTodayLocalDateIso, parseLocalDateIso } from '@/src/lib/local-date';
import { supabase } from '@/src/lib/supabase';

type ReportingPeriodRow = {
  end_date: string | null;
  id: string;
  start_date: string;
  status: string;
  title: string;
};

function mapReportingPeriod(row: ReportingPeriodRow): ReportingPeriod {
  return {
    endDate: row.end_date,
    id: row.id,
    startDate: row.start_date,
    status: row.status === 'closed' ? 'closed' : 'active',
    title: row.title,
  };
}

export function formatReportingPeriodTitleFromDate(date: Date) {
  const formatted = new Intl.DateTimeFormat('ru-RU', {
    month: 'long',
    year: 'numeric',
  }).format(date);

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatReportingPeriodStartLabel(startDate: string) {
  const parsedDate = parseLocalDateIso(startDate);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Дата не указана';
  }

  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsedDate);
}

export async function getActiveReportingPeriod(): Promise<ReportingPeriod | null> {
  const { data, error } = await supabase.rpc('get_active_reporting_period').maybeSingle<ReportingPeriodRow>();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return mapReportingPeriod(data);
}

export async function startReportingPeriod(input: StartReportingPeriodInput) {
  const { data, error } = await supabase
    .rpc('start_reporting_period', {
      p_start_date: input.startDate,
      p_local_date: getTodayLocalDateIso(),
    })
    .single<ReportingPeriodRow>();

  if (error) {
    throw error;
  }

  return mapReportingPeriod(data);
}

export async function updateActiveReportingPeriodStartDate(
  input: UpdateActiveReportingPeriodStartDateInput
) {
  const { data, error } = await supabase
    .rpc('update_active_reporting_period_start_date', {
      p_start_date: input.startDate,
      p_local_date: getTodayLocalDateIso(),
    })
    .single<ReportingPeriodRow>();

  if (error) {
    throw error;
  }

  return mapReportingPeriod(data);
}

export async function deleteActiveReportingPeriod(): Promise<ReportingPeriod | null> {
  const { data, error } = await supabase.rpc('delete_active_reporting_period').maybeSingle<ReportingPeriodRow>();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  return mapReportingPeriod(data);
}
