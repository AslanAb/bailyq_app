import { Platform } from 'react-native';

import { supabase } from '@/src/lib/supabase';

import { AppVersionPolicy, SupportedPlatform } from './app-updates.types';

const APP_VERSION_POLICY_COLUMNS =
  'platform, minimum_supported_version, latest_version, force_update, title, message, store_url';

export async function fetchCurrentPlatformVersionPolicy(): Promise<AppVersionPolicy | null> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    return null;
  }

  const platform = Platform.OS as SupportedPlatform;

  const { data, error } = await supabase
    .from('app_version_policies')
    .select(APP_VERSION_POLICY_COLUMNS)
    .eq('platform', platform)
    .maybeSingle();

  if (error) {
    console.warn('Failed to fetch app version policy', error);
    return null;
  }

  if (!data) {
    return null;
  }

  return {
    platform: data.platform as SupportedPlatform,
    minimumSupportedVersion: data.minimum_supported_version,
    latestVersion: data.latest_version,
    forceUpdate: data.force_update,
    title: data.title,
    message: data.message,
    storeUrl: data.store_url,
  };
}
