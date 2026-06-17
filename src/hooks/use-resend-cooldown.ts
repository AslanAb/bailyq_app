import { useCallback, useEffect, useState } from 'react';

export const RESEND_COOLDOWN_SECONDS = 60;

function formatCooldown(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

type UseResendCooldownOptions = {
  durationSeconds?: number;
  startImmediately?: boolean;
};

export function useResendCooldown({
  durationSeconds = RESEND_COOLDOWN_SECONDS,
  startImmediately = true,
}: UseResendCooldownOptions = {}) {
  const [cooldown, setCooldown] = useState(startImmediately ? durationSeconds : 0);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      setCooldown((seconds) => seconds - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [cooldown]);

  const restartCooldown = useCallback(() => {
    setCooldown(durationSeconds);
  }, [durationSeconds]);

  const getResendLabel = useCallback(
    ({
      idleLabel,
      cooldownLabel,
      loadingLabel,
      loading,
    }: {
      idleLabel: string;
      cooldownLabel: string;
      loadingLabel: string;
      loading: boolean;
    }) => {
      if (loading) {
        return loadingLabel;
      }

      if (cooldown > 0) {
        return `${cooldownLabel} ${formatCooldown(cooldown)}`;
      }

      return idleLabel;
    },
    [cooldown]
  );

  return {
    cooldown,
    isResendDisabled: cooldown > 0,
    restartCooldown,
    getResendLabel,
  };
}
