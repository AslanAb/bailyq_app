import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { PropsWithChildren, useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { AppUpdateGate } from '@/src/components/app-update-gate';
import { fetchCurrentPlatformVersionPolicy } from '@/src/features/app-updates/app-updates.repository';
import { StoreUpdatePrompt } from '@/src/features/app-updates/app-updates.types';

const FALLBACK_ANDROID_PACKAGE_NAME = 'com.bailyq.app';

function parseVersion(version: string | null | undefined) {
  if (!version) {
    return [];
  }

  return version
    .split(/[^\d]+/)
    .filter(Boolean)
    .map((part) => Number(part));
}

function compareVersions(left: string | null | undefined, right: string | null | undefined) {
  const leftParts = parseVersion(left);
  const rightParts = parseVersion(right);
  const maxLength = Math.max(leftParts.length, rightParts.length);

  for (let index = 0; index < maxLength; index += 1) {
    const leftPart = leftParts[index] ?? 0;
    const rightPart = rightParts[index] ?? 0;

    if (leftPart > rightPart) {
      return 1;
    }

    if (leftPart < rightPart) {
      return -1;
    }
  }

  return 0;
}

function getCurrentAppVersion() {
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? null;
}

function getFallbackStoreUrl() {
  if (Platform.OS === 'android') {
    const packageName = Application.applicationId ?? FALLBACK_ANDROID_PACKAGE_NAME;
    return `https://play.google.com/store/apps/details?id=${packageName}`;
  }

  return '';
}

async function buildStorePrompt(currentVersion: string | null, fallbackStoreUrl: string) {
  const policy = await fetchCurrentPlatformVersionPolicy();

  if (!policy) {
    return null;
  }

  const minimumVersionDiff = compareVersions(currentVersion, policy.minimumSupportedVersion);
  const latestVersionDiff = compareVersions(currentVersion, policy.latestVersion);

  if (minimumVersionDiff < 0) {
    return {
      required: true,
      title: policy.title ?? 'Нужно обновить приложение',
      message:
        policy.message ??
        'Текущая версия больше не поддерживается. Обновите приложение через Google Play, чтобы продолжить работу.',
      storeUrl: policy.storeUrl ?? fallbackStoreUrl,
    };
  }

  if (policy.latestVersion && latestVersionDiff < 0) {
    return {
      required: policy.forceUpdate,
      title: policy.title ?? 'Доступна новая версия',
      message:
        policy.message ??
        'В Google Play уже опубликована более свежая версия приложения. Рекомендуем обновиться.',
      storeUrl: policy.storeUrl ?? fallbackStoreUrl,
    };
  }

  return null;
}

export function AppUpdateProvider({ children }: PropsWithChildren) {
  const [storePrompt, setStorePrompt] = useState<StoreUpdatePrompt | null>(null);
  const [isOtaUpdateReady, setIsOtaUpdateReady] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const fallbackStoreUrl = getFallbackStoreUrl();

  useEffect(() => {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
      return;
    }

    let isCancelled = false;

    const syncUpdates = async () => {
      const currentVersion = getCurrentAppVersion();
      const nextStorePrompt = await buildStorePrompt(currentVersion, fallbackStoreUrl);

      if (isCancelled) {
        return;
      }

      setStorePrompt(nextStorePrompt);

      if (nextStorePrompt || __DEV__ || !Updates.isEnabled) {
        return;
      }

      try {
        const update = await Updates.checkForUpdateAsync();

        if (isCancelled || !update.isAvailable) {
          return;
        }

        await Updates.fetchUpdateAsync();

        if (!isCancelled) {
          setIsOtaUpdateReady(true);
        }
      } catch (error) {
        console.warn('Failed to check OTA update', error);
      }
    };

    void syncUpdates();

    return () => {
      isCancelled = true;
    };
  }, [fallbackStoreUrl]);

  const handleOpenStore = async () => {
    if (!storePrompt?.storeUrl) {
      return;
    }

    setIsBusy(true);

    try {
      await Linking.openURL(storePrompt.storeUrl);
    } catch (primaryError) {
      if (!fallbackStoreUrl || fallbackStoreUrl === storePrompt.storeUrl) {
        console.warn('Failed to open store url', primaryError);
      } else {
        await Linking.openURL(fallbackStoreUrl);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleReload = async () => {
    setIsBusy(true);

    try {
      await Updates.reloadAsync();
    } finally {
      setIsBusy(false);
    }
  };

  const handleDismiss = () => {
    if (storePrompt?.required) {
      return;
    }

    setStorePrompt(null);
    setIsOtaUpdateReady(false);
  };

  const isVisible = Boolean(storePrompt) || isOtaUpdateReady;

  return (
    <>
      {children}
      <AppUpdateGate
        isVisible={isVisible}
        isBusy={isBusy}
        isOtaUpdate={Boolean(isOtaUpdateReady && !storePrompt)}
        storePrompt={storePrompt}
        onPrimaryAction={storePrompt ? handleOpenStore : handleReload}
        onSecondaryAction={handleDismiss}
      />
    </>
  );
}
