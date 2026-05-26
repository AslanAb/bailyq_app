import { useCallback, useState } from 'react';

import { resetAppQueryCache } from '@/src/lib/query-client';

type ScreenRefreshHandler = () => Promise<unknown>;

export function useScreenRefresh(refreshHandler: ScreenRefreshHandler) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    if (isRefreshing) {
      return;
    }

    setIsRefreshing(true);

    try {
      await resetAppQueryCache();
      await refreshHandler();
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, refreshHandler]);

  return {
    isRefreshing,
    onRefresh,
  };
}
