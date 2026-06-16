import { useEffect, useState } from 'react';

type UseTypewriterTextOptions = {
  speedMs?: number;
  startDelayMs?: number;
  enabled?: boolean;
};

export function useTypewriterText(
  text: string,
  { speedMs = 48, startDelayMs = 350, enabled = true }: UseTypewriterTextOptions = {}
) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setVisibleCount(0);
      setIsComplete(false);
      return;
    }

    setVisibleCount(0);
    setIsComplete(false);

    if (!text.length) {
      setIsComplete(true);
      return;
    }

    let intervalId: ReturnType<typeof setInterval> | undefined;
    const startId = setTimeout(() => {
      let current = 0;

      intervalId = setInterval(() => {
        current += 1;
        setVisibleCount(current);

        if (current >= text.length) {
          setIsComplete(true);
          if (intervalId) {
            clearInterval(intervalId);
          }
        }
      }, speedMs);
    }, startDelayMs);

    return () => {
      clearTimeout(startId);
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [enabled, speedMs, startDelayMs, text]);

  return {
    displayedText: text.slice(0, visibleCount),
    visibleCount,
    isComplete,
  };
}
