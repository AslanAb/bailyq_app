import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Appearance, Platform } from 'react-native';

import { setActiveAppTheme } from '@/src/theme/colors';
import { createNavigationTheme } from '@/src/theme/navigation';
import {
  APP_THEMES,
  DEFAULT_APP_THEME_ID,
  resolveAppThemeId,
  type AppThemeId,
} from '@/src/theme/themes';

const APP_THEME_STORAGE_KEY = '@zhaneko/app-theme';

type ThemeContextValue = {
  themeId: AppThemeId;
  setThemeId: (themeId: AppThemeId) => Promise<void>;
  isReady: boolean;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

async function readStoredThemeId() {
  try {
    const storedThemeId = await AsyncStorage.getItem(APP_THEME_STORAGE_KEY);
    return resolveAppThemeId(storedThemeId);
  } catch {
    return DEFAULT_APP_THEME_ID;
  }
}

function applyNativeTheme(themeId: AppThemeId) {
  const theme = APP_THEMES[themeId];
  setActiveAppTheme(themeId);

  if (Platform.OS !== 'web' && typeof Appearance.setColorScheme === 'function') {
    Appearance.setColorScheme(theme.colorScheme);
  }
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [themeId, setThemeIdState] = useState<AppThemeId>(DEFAULT_APP_THEME_ID);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    void (async () => {
      const storedThemeId = await readStoredThemeId();

      if (!isMounted) {
        return;
      }

      applyNativeTheme(storedThemeId);
      setThemeIdState(storedThemeId);
      setIsReady(true);
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  const setThemeId = useCallback(async (nextThemeId: AppThemeId) => {
    if (!APP_THEMES[nextThemeId].available) {
      return;
    }

    applyNativeTheme(nextThemeId);
    setThemeIdState(nextThemeId);

    try {
      await AsyncStorage.setItem(APP_THEME_STORAGE_KEY, nextThemeId);
    } catch {
      // Theme is already applied in memory; persistence failure is non-blocking.
    }
  }, []);

  const value = useMemo(
    () => ({
      themeId,
      setThemeId,
      isReady,
    }),
    [isReady, setThemeId, themeId]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useAppTheme must be used within ThemeProvider');
  }

  const theme = APP_THEMES[context.themeId];

  return {
    ...context,
    theme,
    colorScheme: theme.colorScheme,
    colors: theme.colors,
    navigationTheme: createNavigationTheme(context.themeId),
  };
}
