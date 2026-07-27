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

import { setActiveAppAccent, setActiveAppTheme } from '@/src/theme/colors';
import { createNavigationTheme } from '@/src/theme/navigation';
import {
  APP_THEMES,
  DEFAULT_APP_ACCENT_ID,
  DEFAULT_APP_THEME_ID,
  resolveAppAccentId,
  resolveAppThemeId,
  resolveThemeColors,
  type AppAccentId,
  type AppThemeId,
} from '@/src/theme/themes';

const APP_THEME_STORAGE_KEY = '@zhaneko/app-theme';
const APP_ACCENT_STORAGE_KEY = '@zhaneko/accent';

type ThemeContextValue = {
  themeId: AppThemeId;
  accentId: AppAccentId;
  setThemeId: (themeId: AppThemeId) => Promise<void>;
  setAccentId: (accentId: AppAccentId) => Promise<void>;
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

async function readStoredAccentId() {
  try {
    const storedAccentId = await AsyncStorage.getItem(APP_ACCENT_STORAGE_KEY);
    return resolveAppAccentId(storedAccentId);
  } catch {
    return DEFAULT_APP_ACCENT_ID;
  }
}

function applyNativeTheme(themeId: AppThemeId, accentId: AppAccentId) {
  const theme = APP_THEMES[themeId];
  setActiveAppTheme(themeId);
  setActiveAppAccent(accentId);

  if (Platform.OS !== 'web' && typeof Appearance.setColorScheme === 'function') {
    Appearance.setColorScheme(theme.colorScheme);
  }
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [themeId, setThemeIdState] = useState<AppThemeId>(DEFAULT_APP_THEME_ID);
  const [accentId, setAccentIdState] = useState<AppAccentId>(DEFAULT_APP_ACCENT_ID);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    void (async () => {
      const [storedThemeId, storedAccentId] = await Promise.all([
        readStoredThemeId(),
        readStoredAccentId(),
      ]);

      if (!isMounted) {
        return;
      }

      applyNativeTheme(storedThemeId, storedAccentId);
      setThemeIdState(storedThemeId);
      setAccentIdState(storedAccentId);
      setIsReady(true);
    })();

    return () => {
      isMounted = false;
    };
  }, []);

  const setThemeId = useCallback(
    async (nextThemeId: AppThemeId) => {
      if (!APP_THEMES[nextThemeId].available) {
        return;
      }

      applyNativeTheme(nextThemeId, accentId);
      setThemeIdState(nextThemeId);

      try {
        await AsyncStorage.setItem(APP_THEME_STORAGE_KEY, nextThemeId);
      } catch {
        // Theme is already applied in memory; persistence failure is non-blocking.
      }
    },
    [accentId]
  );

  const setAccentId = useCallback(
    async (nextAccentId: AppAccentId) => {
      applyNativeTheme(themeId, nextAccentId);
      setAccentIdState(nextAccentId);

      try {
        await AsyncStorage.setItem(APP_ACCENT_STORAGE_KEY, nextAccentId);
      } catch {
        // Accent is already applied in memory; persistence failure is non-blocking.
      }
    },
    [themeId]
  );

  const value = useMemo(
    () => ({
      themeId,
      accentId,
      setThemeId,
      setAccentId,
      isReady,
    }),
    [accentId, isReady, setAccentId, setThemeId, themeId]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useAppTheme must be used within ThemeProvider');
  }

  const theme = APP_THEMES[context.themeId];
  const colors = resolveThemeColors(context.themeId, context.accentId);

  return {
    ...context,
    theme,
    colorScheme: theme.colorScheme,
    colors,
    navigationTheme: createNavigationTheme(context.themeId, context.accentId),
  };
}
