import { Platform } from 'react-native';

import { supabase } from '@/src/lib/supabase';

import { AppVersionPolicy, SupportedPlatform } from './app-updates.types';

const APP_VERSION_POLICY_COLUMNS =
  'platform, minimum_supported_version, latest_version, force_update, title, message, store_url';
const MISSING_TABLE_ERROR_CODE = 'PGRST205';

let isAppVersionPolicyTableUnavailable = false;

function isMissingAppVersionPolicyTableError(error: { code?: string; message?: string } | null) {
  if (!error) {
    return false;
  }

  return (
    error.code === MISSING_TABLE_ERROR_CODE &&
    error.message?.includes("'public.app_version_policies'") === true
  );
}

export async function fetchCurrentPlatformVersionPolicy(): Promise<AppVersionPolicy | null> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
    return null;
  }

  if (isAppVersionPolicyTableUnavailable) {
    return null;
  }

  const platform = Platform.OS as SupportedPlatform;

  const { data, error } = await supabase
    .from('app_version_policies')
    .select(APP_VERSION_POLICY_COLUMNS)
    .eq('platform', platform)
    .maybeSingle();

  if (error) {
    if (isMissingAppVersionPolicyTableError(error)) {
      isAppVersionPolicyTableUnavailable = true;
      return null;
    }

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
