import type { User } from '@supabase/supabase-js';

import { supabase } from '@/src/lib/supabase';

/** Uses local session (no /auth/v1/user round-trip). */
export async function getAuthedUser(): Promise<User> {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  const user = session?.user;

  if (!user) {
    throw new Error('Пользователь не авторизован.');
  }

  return user;
}
