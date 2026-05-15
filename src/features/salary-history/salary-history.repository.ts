import { supabase } from '@/src/lib/supabase';

export type CreateSalaryHistoryInput = {
  amount: number;
  comment: string | null;
  effectiveFromMonth: string;
  payoutDayFrom: number;
  payoutDayTo: number;
};

async function getCurrentUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!user) {
    throw new Error('Пользователь не авторизован.');
  }

  return user;
}

export async function createSalaryHistoryEntry(input: CreateSalaryHistoryInput) {
  const user = await getCurrentUser();

  const { error } = await supabase.from('salary_history').insert({
    user_id: user.id,
    amount: input.amount,
    effective_from_month: input.effectiveFromMonth,
    payout_day_from: input.payoutDayFrom,
    payout_day_to: input.payoutDayTo,
    comment: input.comment,
  });

  if (error) {
    throw error;
  }
}
