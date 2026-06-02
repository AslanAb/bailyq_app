import { Slot, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { AuthLoadingScreen } from '@/src/components/auth-loading-screen';
import { useSession } from '@/src/providers/session-provider';

export default function AuthLayout() {
  const { isLoading, session } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session) {
      router.replace('/transactions');
    }
  }, [router, session]);

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (session) {
    return <AuthLoadingScreen />;
  }

  return <Slot />;
}
