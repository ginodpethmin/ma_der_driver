import { useEffect, useState } from 'react';
import { AppState, AppStateStatus, useColorScheme } from 'react-native';
import { darkMapStyle, lightMapStyle } from '../constants/mapStyle';
import { useDriverStore } from '../store/useDriverStore';

/**
 * Auto-detects whether the app should be in dark or light mode based on the time of day:
 * - Daytime (Light Mode): 06:00 AM (06:00) to 06:00 PM (18:00)
 * - Nighttime (Dark Mode): 06:00 PM (18:00) to 06:00 AM (06:00)
 *
 * Checks automatically every 30 seconds and whenever the app returns to the foreground.
 */
export const isNightTime = (date = new Date()): boolean => {
  const hours = date.getHours();
  // 18:00 (6 PM) until 06:00 (6 AM)
  return hours >= 18 || hours < 6;
};

export interface ThemeColors {
  isDark: boolean;
  theme: 'dark' | 'light';
  statusBarStyle: 'light-content' | 'dark-content';
  mapStyle: any[];
  screenBg: string;

  // Top Header & Earnings Glass
  headerCardBg: string;
  headerCardBorder: string;
  earningsPillBg: string;
  currencyCodeColor: string;
  earningsValueColor: string;
  todayTextColor: string;
  todayIconColor: string;
  prefButtonBg: string;
  prefButtonBorder: string;
  prefButtonIconColor: string;
  avatarBorderColor: string;

  // Floating map buttons (Safety, Recenter, Trends)
  floatingBtnBg: string;
  floatingBtnBorder: string;
  floatingBtnShadowColor: string;
  floatingBtnShadowOpacity: number;
}

export function useTimeBasedTheme(): ThemeColors {
  const mapThemeMode = useDriverStore((state) => state.appSettings.mapThemeMode);
  const systemColorScheme = useColorScheme();
  const [timeIsDark, setTimeIsDark] = useState<boolean>(() => isNightTime());

  useEffect(() => {
    // Check periodically so the app transitions smoothly during driving
    const interval = setInterval(() => {
      const night = isNightTime();
      setTimeIsDark((prev) => (prev !== night ? night : prev));
    }, 30000);

    // Also check immediately when app resumes from background
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        setTimeIsDark(isNightTime());
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, []);

  const isDark =
    mapThemeMode === 'dark'
      ? true
      : mapThemeMode === 'light'
        ? false
        : timeIsDark || systemColorScheme === 'dark';

  return {
    isDark,
    theme: isDark ? 'dark' : 'light',
    statusBarStyle: isDark ? 'light-content' : 'dark-content',
    mapStyle: isDark ? darkMapStyle : lightMapStyle,
    screenBg: isDark ? '#121212' : '#F1F5F9',

    // Top Header & Earnings Glass
    headerCardBg: isDark ? 'rgba(28, 28, 30, 0.94)' : 'rgba(255, 255, 255, 0.95)',
    headerCardBorder: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.08)',
    earningsPillBg: isDark ? 'rgba(36, 36, 38, 0.95)' : 'rgba(243, 244, 246, 0.95)',
    currencyCodeColor: isDark ? '#9E9E9E' : '#6B7280',
    earningsValueColor: isDark ? '#FFFFFF' : '#0F172A',
    todayTextColor: isDark ? '#FFFFFF' : '#0F172A',
    todayIconColor: isDark ? '#FFFFFF' : '#000000',
    prefButtonBg: isDark ? 'rgba(28, 28, 30, 0.94)' : 'rgba(255, 255, 255, 0.95)',
    prefButtonBorder: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.08)',
    prefButtonIconColor: isDark ? '#FFFFFF' : '#000000',
    avatarBorderColor: isDark ? 'rgba(255, 255, 255, 0.92)' : '#FFFFFF',

    // Floating map buttons (Safety, Recenter, Trends)
    floatingBtnBg: isDark ? 'rgba(28, 28, 30, 0.94)' : 'rgba(255, 255, 255, 0.96)',
    floatingBtnBorder: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.08)',
    floatingBtnShadowColor: '#000000',
    floatingBtnShadowOpacity: isDark ? 0.35 : 0.14,
  };
}
