import { supabase } from '@/src/lib/supabase';

const AUTH_REQUEST_TIMEOUT_MS = 30_000;

async function deferAuthTick() {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

async function withAuthTimeout<T>(
  promise: Promise<T>,
  timeoutMessage: string
): Promise<T> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, AUTH_REQUEST_TIMEOUT_MS);
  });

  return Promise.race([promise, timeoutPromise]);
}

export async function changeUserPassword(currentPassword: string, newPassword: string) {
  const trimmedCurrentPassword = currentPassword.trim();
  const trimmedNewPassword = newPassword.trim();

  return withAuthTimeout(
    (async () => {
      await deferAuthTick();

      const { data: sessionData } = await supabase.auth.getSession();
      const email = sessionData.session?.user.email;

      if (!email) {
        return {
          data: { user: null },
          error: {
            message: 'Не удалось определить email пользователя.',
            name: 'AuthError',
            status: 401,
          },
        };
      }

      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email,
        password: trimmedCurrentPassword,
      });

      if (verifyError) {
        return { data: { user: null }, error: verifyError };
      }

      await deferAuthTick();

      return supabase.auth.updateUser({
        password: trimmedNewPassword,
      });
    })(),
    'Сервер не ответил вовремя. Проверьте интернет и попробуйте снова.'
  );
}

export async function updateUserPassword(password: string) {
  const trimmedPassword = password.trim();

  return withAuthTimeout(
    (async () => {
      await deferAuthTick();

      return supabase.auth.updateUser({
        password: trimmedPassword,
      });
    })(),
    'Сервер не ответил вовремя. Проверьте интернет и попробуйте снова.'
  );
}
