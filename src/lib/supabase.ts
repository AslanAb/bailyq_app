import { AppState, Platform } from 'react-native';
import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';

import { resolveSupabaseAnonKey, resolveSupabaseUrl } from '@/src/lib/supabase-env';
import { createSafeFetch } from '@/src/lib/safe-fetch';

export const supabase = createClient(resolveSupabaseUrl(), resolveSupabaseAnonKey(), {
  global: {
    fetch: createSafeFetch(),
  },
  auth: {
    ...(Platform.OS !== 'web'
      ? {
          storage: AsyncStorage,
          lock: processLock,
        }
      : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
