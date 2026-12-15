import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_FONTS } from '../../constants/typography';
import { useTimeBasedTheme } from '../../hooks/useTimeBasedTheme';

export interface ScreenPalette {
  isDark: boolean;
  bg: string;
  card: string;
  cardMuted: string;
  surfaceMuted: string;
  heroBg: string;
  heroSubtext: string;
  border: string;
  borderStrong: string;
  text: string;
  subtext: string;
  placeholder: string;
  primary: string;
  primaryText: string;
  icon: string;
  iconMuted: string;
  iconOnPrimary: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
}

/**
 * Returns semantic surface, monochrome icon, CTA, and typography tokens:
 * - Light mode preserves crisp white cards & Ma Der Gold (#FFD700) accents with pure black icons.
 * - Dark mode matches Uber Driver monochrome OLED surfaces (#121212 / #1A1A1C / #242426 / #2C2C2E) with white icons.
 */
export function useScreenPalette(): ScreenPalette {
  const { isDark } = useTimeBasedTheme();
  return {
    isDark,
    bg: isDark ? '#121212' : '#FFFFFF',
    card: isDark ? '#161618' : '#FFFFFF',
    cardMuted: isDark ? '#242426' : '#F1F5F9',
    surfaceMuted: isDark ? '#2C2C2E' : '#E2E8F0',
    heroBg: isDark ? '#1C1C1E' : '#0F172A',
    heroSubtext: isDark ? '#9E9E9E' : '#CBD5E1',
    border: isDark ? '#2A2A2C' : '#F1F5F9',
    borderStrong: isDark ? '#3A3A3C' : '#E2E8F0',
    text: isDark ? '#FFFFFF' : '#0F172A',
    subtext: isDark ? '#9E9E9E' : '#64748B',
    placeholder: isDark ? '#71717A' : '#94A3B8',
    primary: isDark ? '#FFFFFF' : '#FFD700',
    primaryText: isDark ? '#000000' : '#1E2723',
    icon: isDark ? '#FFFFFF' : '#000000',
    iconMuted: isDark ? '#A1A1AA' : '#000000',
    iconOnPrimary: isDark ? '#000000' : '#1E2723',
    accent: isDark ? '#FFFFFF' : '#0F172A',
    accentSoft: isDark ? '#242426' : '#F1F5F9',
    success: isDark ? '#FFFFFF' : '#16A34A',
    successSoft: isDark ? '#242426' : '#DCFCE7',
    warning: isDark ? '#FFFFFF' : '#F59E0B',
    warningSoft: isDark ? '#242426' : '#FEF3C7',
    danger: '#DC2626',
    dangerSoft: isDark ? '#2A1616' : '#FEE2E2',
  };
}

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightElement?: React.ReactNode;
}

/**
 * Shared safe-area top header used across all driver drawer and detail screens.
 */
export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightElement,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const palette = useScreenPalette();

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: Math.max(insets.top + 8, 18),
          backgroundColor: palette.bg,
          borderBottomColor: palette.border,
        },
      ]}
    >
      <StatusBar barStyle={palette.isDark ? 'light-content' : 'dark-content'} />
      <TouchableOpacity
        onPress={handleBack}
        style={[
          styles.backBtn,
          { backgroundColor: palette.cardMuted, borderColor: palette.border },
        ]}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Ionicons name="arrow-back" size={22} color={palette.icon} />
      </TouchableOpacity>

      <View style={styles.titleCol}>
        <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: palette.subtext }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.rightCol}>{rightElement || null}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  titleCol: {
    flex: 1,
    marginHorizontal: 14,
  },
  title: {
    fontSize: 22,
    fontFamily: APP_FONTS.gevora,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  rightCol: {
    minWidth: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
