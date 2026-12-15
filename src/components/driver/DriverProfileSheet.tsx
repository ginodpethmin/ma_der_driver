import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_FONTS } from '../../constants/typography';
import { useDriverStore } from '../../store/useDriverStore';
import { formatTenure } from '../../utils/formatters';
import { useScreenPalette } from './ScreenHeader';

interface DriverProfileSheetProps {
  visible: boolean;
  onClose: () => void;
  onOpenSafety?: () => void;
  onLogout?: () => Promise<void> | void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/**
 * Left-sliding unified Driver Hub opened from the top-left avatar, consolidating
 * profile details, quick tools, earning programs, money history, notices, settings, and scorecard.
 */
export const DriverProfileSheet: React.FC<DriverProfileSheetProps> = ({
  visible,
  onClose,
  onOpenSafety,
  onLogout,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const palette = useScreenPalette();

  const driverProfile = useDriverStore((s) => s.driverProfile);
  const performanceStats = useDriverStore((s) => s.performanceStats);
  const questsSummary = useDriverStore((s) => s.questsSummary);
  const commissionOverview = useDriverStore((s) => s.commissionOverview);
  const fetchDriverPerformance = useDriverStore((s) => s.fetchDriverPerformance);
  const fetchDriverQuests = useDriverStore((s) => s.fetchDriverQuests);
  const fetchDriverCommission = useDriverStore((s) => s.fetchDriverCommission);
  const refreshDriverProfile = useDriverStore((s) => s.refreshDriverProfile);
  const logoutDriver = useDriverStore((s) => s.logoutDriver);

  const [mounted, setMounted] = useState(visible);
  const slideX = useRef(new Animated.Value(-SCREEN_WIDTH)).current;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      slideX.setValue(-SCREEN_WIDTH);
      Animated.timing(slideX, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();

      fetchDriverPerformance().catch(() => {});
      fetchDriverQuests().catch(() => {});
      fetchDriverCommission().catch(() => {});
      refreshDriverProfile().catch(() => {});
    } else if (mounted) {
      Animated.timing(slideX, {
        toValue: -SCREEN_WIDTH,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        setMounted(false);
      });
    }
  }, [visible, mounted, slideX, fetchDriverPerformance, fetchDriverQuests, refreshDriverProfile]);

  const handleClose = (afterClosed?: () => void) => {
    Animated.timing(slideX, {
      toValue: -SCREEN_WIDTH,
      duration: 210,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setMounted(false);
      onClose();
      if (afterClosed) {
        setTimeout(afterClosed, 50);
      }
    });
  };

  const navigateAndClose = (route: Href) => {
    handleClose(() => {
      router.navigate(route);
    });
  };

  const handleSafetyTilePress = () => {
    if (onOpenSafety) {
      handleClose(onOpenSafety);
    } else {
      navigateAndClose('/help');
    }
  };

  const handleLogoutPress = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of your driver account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: () => {
          handleClose(async () => {
            if (onLogout) {
              await onLogout();
            } else {
              await logoutDriver();
              if (!__DEV__) {
                router.replace('/login');
              }
            }
          });
        },
      },
    ]);
  };

  const avatarUrl =
    driverProfile?.avatarUrl ||
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80';
  const displayName = driverProfile?.name || 'Driver';

  const acceptanceRate = performanceStats?.acceptanceRate ?? 100;
  const rating = performanceStats?.rating ?? driverProfile?.rating ?? 5.0;
  const cancellationRate = performanceStats?.cancellationRate ?? 0;
  const scorePoints = performanceStats?.scorePoints ?? questsSummary?.totalScorePoints ?? 0;
  const totalTrips = performanceStats?.completedTrips ?? 0;
  const journeyLabel = formatTenure(performanceStats?.joinedAt);
  const unlockedPromosCount = questsSummary?.unlockedPromosCount ?? 0;

  const vehicleSubtitle =
    driverProfile?.vehicleModel && driverProfile?.vehiclePlate
      ? `${driverProfile.vehicleModel} · ${driverProfile.vehiclePlate}`
      : driverProfile?.vehicleModel || 'Add vehicle details';

  if (!mounted) return null;

  const renderSectionRow = (options: {
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    route: Href;
    subtitle?: string;
    pillText?: string;
    badgeCount?: number;
    showDivider?: boolean;
  }) => {
    const {
      icon,
      title,
      route,
      subtitle,
      pillText,
      badgeCount,
      showDivider = true,
    } = options;

    return (
      <TouchableOpacity
        key={title}
        onPress={() => navigateAndClose(route)}
        style={[
          styles.listRow,
          showDivider && { borderBottomWidth: 1, borderBottomColor: palette.border },
        ]}
        activeOpacity={0.75}
      >
        <View style={styles.rowIconWrap}>
          <Ionicons name={icon} size={22} color={palette.icon} />
        </View>
        <View style={styles.rowTextWrap}>
          <Text style={[styles.rowTitle, { color: palette.text }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.rowSubtitle, { color: palette.subtext }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {pillText ? (
          <View style={[styles.pillTag, { backgroundColor: palette.cardMuted }]}>
            <Text style={[styles.pillTagText, { color: palette.text }]}>{pillText}</Text>
          </View>
        ) : null}
        {badgeCount && badgeCount > 0 ? (
          <View style={[styles.countBadge, { backgroundColor: palette.primary }]}>
            <Text style={[styles.countBadgeText, { color: palette.primaryText }]}>
              {badgeCount}
            </Text>
          </View>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={palette.iconMuted} />
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={() => handleClose()}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.sheetContainer,
            {
              backgroundColor: palette.bg,
              transform: [{ translateX: slideX }],
            },
          ]}
        >
          {/* Top Close Row */}
          <View style={[styles.topCloseRow, { paddingTop: Math.max(insets.top + 8, 20) }]}>
            <TouchableOpacity
              onPress={() => handleClose()}
              style={[
                styles.closeIconBtn,
                { backgroundColor: palette.cardMuted, borderColor: palette.border },
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Close profile hub"
            >
              <Ionicons name="close" size={22} color={palette.icon} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom + 24, 36) },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Top Bordered Profile Hero Card */}
            <TouchableOpacity
              onPress={() => navigateAndClose('/profile')}
              style={[
                styles.profileHeroCard,
                { backgroundColor: palette.card, borderColor: palette.borderStrong },
              ]}
              activeOpacity={0.85}
            >
              <View style={styles.heroTopRow}>
                <Image
                  source={{ uri: avatarUrl }}
                  resizeMode="cover"
                  style={[styles.avatarImg, { borderColor: palette.borderStrong }]}
                />
                <View style={[styles.publicProfileBtn, { backgroundColor: palette.cardMuted }]}>
                  <Text style={[styles.publicProfileText, { color: palette.text }]}>
                    Public profile
                  </Text>
                </View>
              </View>

              <Text style={[styles.driverNameText, { color: palette.text }]} numberOfLines={1}>
                {displayName}
              </Text>

              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color={palette.icon} />
                <Text style={[styles.ratingText, { color: palette.text }]}>
                  {Number(rating).toFixed(2)}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Quick Action Tiles: Help | Safety | Settings */}
            <View style={styles.quickRow}>
              <TouchableOpacity
                onPress={() => navigateAndClose('/help')}
                style={[styles.quickTile, { backgroundColor: palette.cardMuted }]}
                activeOpacity={0.8}
              >
                <Ionicons name="help-circle" size={24} color={palette.icon} />
                <Text style={[styles.quickLabel, { color: palette.text }]}>Help</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSafetyTilePress}
                style={[styles.quickTile, { backgroundColor: palette.cardMuted }]}
                activeOpacity={0.8}
              >
                <Ionicons name="shield" size={24} color={palette.icon} />
                <Text style={[styles.quickLabel, { color: palette.text }]}>Safety</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateAndClose('/settings')}
                style={[styles.quickTile, { backgroundColor: palette.cardMuted }]}
                activeOpacity={0.8}
              >
                <Ionicons name="settings" size={24} color={palette.icon} />
                <Text style={[styles.quickLabel, { color: palette.text }]}>Settings</Text>
              </TouchableOpacity>
            </View>

            {/* More ways to earn */}
            <Text style={[styles.groupHeading, { color: palette.text }]}>More ways to earn</Text>
            <View style={styles.sectionBlock}>
              {renderSectionRow({
                icon: 'compass',
                title: 'Opportunities & quests',
                route: '/opportunities',
                subtitle: 'Score challenges & unlocked bonuses',
                badgeCount: unlockedPromosCount,
              })}
              {renderSectionRow({
                icon: 'gift',
                title: 'Refer a friend',
                route: '/refer',
                pillText: '+100K ₭',
                showDivider: false,
              })}
            </View>

            {/* Money */}
            <Text style={[styles.groupHeading, { color: palette.text }]}>Money</Text>
            <View style={styles.sectionBlock}>
              {renderSectionRow({
                icon: 'wallet',
                title: 'Earnings & payouts',
                route: '/earnings',
              })}
              {renderSectionRow({
                icon: 'qr-code',
                title: '8% Commission & QR pay',
                route: '/commission',
                subtitle: 'BCEL One & LDB QR settlement',
                pillText:
                  (commissionOverview?.account?.owedLak ?? 0) > 0
                    ? `${Math.round(commissionOverview!.account.owedLak).toLocaleString()} ₭`
                    : undefined,
              })}
              {renderSectionRow({
                icon: 'time',
                title: 'Activity history',
                route: '/activity',
                showDivider: false,
              })}
            </View>

            {/* Manage & Updates */}
            <Text style={[styles.groupHeading, { color: palette.text }]}>Manage & updates</Text>
            <View style={styles.sectionBlock}>
              {renderSectionRow({
                icon: 'car',
                title: 'Vehicles & profile',
                route: '/profile',
                subtitle: vehicleSubtitle,
              })}
              {renderSectionRow({
                icon: 'notifications',
                title: 'Notifications & updates',
                route: '/notices',
                subtitle: 'Alerts, updates & partner rules',
                badgeCount: unlockedPromosCount,
                showDivider: false,
              })}
            </View>

            {/* Settings & Account */}
            <Text style={[styles.groupHeading, { color: palette.text }]}>Settings & account</Text>
            <View style={styles.sectionBlock}>
              {renderSectionRow({
                icon: 'settings',
                title: 'App settings',
                route: '/settings',
                subtitle: 'Alerts, map theme & distance units',
              })}
              {renderSectionRow({
                icon: 'help-circle',
                title: 'Help centre',
                route: '/help',
                subtitle: 'FAQs & emergency 191 dispatch',
              })}
              <TouchableOpacity
                onPress={handleLogoutPress}
                style={styles.listRow}
                activeOpacity={0.75}
              >
                <View style={styles.rowIconWrap}>
                  <Ionicons name="log-out" size={22} color={palette.icon} />
                </View>
                <View style={styles.rowTextWrap}>
                  <Text style={[styles.rowTitle, { color: palette.danger }]}>Log out</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Rides Scorecard (Compact 2x2 Grid) */}
            <View style={styles.ridesHeaderRow}>
              <Text style={[styles.groupHeading, { color: palette.text, marginTop: 0 }]}>Rides</Text>
              <TouchableOpacity
                onPress={() => navigateAndClose('/performance')}
                style={[styles.arrowCircleBtn, { backgroundColor: palette.cardMuted }]}
                activeOpacity={0.8}
              >
                <Ionicons name="chevron-forward" size={18} color={palette.icon} />
              </TouchableOpacity>
            </View>

            <View style={styles.gridRow}>
              <TouchableOpacity
                onPress={() => navigateAndClose('/performance')}
                style={[
                  styles.statCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
                activeOpacity={0.85}
              >
                <Text style={[styles.statBigValue, { color: palette.text }]}>
                  {Math.round(acceptanceRate)}%
                </Text>
                <Text style={[styles.statLabel, { color: palette.subtext }]}>Acceptance rate</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateAndClose('/performance')}
                style={[
                  styles.statCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
                activeOpacity={0.85}
              >
                <Text style={[styles.statBigValue, { color: palette.text }]}>
                  {Math.round(cancellationRate)}%
                </Text>
                <Text style={[styles.statLabel, { color: palette.subtext }]}>Cancellation rate</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.gridRow}>
              <TouchableOpacity
                onPress={() => navigateAndClose('/activity')}
                style={[
                  styles.statCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
                activeOpacity={0.85}
              >
                <Text style={[styles.statBigValue, { color: palette.text }]}>
                  {totalTrips.toLocaleString('en-US')}
                </Text>
                <Text style={[styles.statLabel, { color: palette.subtext }]}>Total trips</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigateAndClose('/opportunities')}
                style={[
                  styles.statCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
                activeOpacity={0.85}
              >
                <Text style={[styles.statBigValue, { color: palette.text }]}>{scorePoints}</Text>
                <Text style={[styles.statLabel, { color: palette.subtext }]}>
                  Driver Score · {journeyLabel}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.versionFooter, { color: palette.subtext }]}>
              Version 1.0.0 (Expo SDK 57)
            </Text>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  sheetContainer: {
    flex: 1,
  },
  topCloseRow: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    alignItems: 'flex-start',
  },
  closeIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 14,
  },
  profileHeroCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  avatarImg: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
  },
  publicProfileBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  publicProfileText: {
    fontSize: 13,
    fontWeight: '700',
  },
  driverNameText: {
    fontSize: 28,
    fontFamily: APP_FONTS.gevora,
    letterSpacing: -0.4,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ratingText: {
    fontSize: 14,
    fontWeight: '700',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickTile: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  quickLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  groupHeading: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 6,
    letterSpacing: -0.3,
  },
  sectionBlock: {
    gap: 0,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    gap: 14,
  },
  rowIconWrap: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextWrap: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  rowSubtitle: {
    fontSize: 13,
    fontWeight: '400',
    marginTop: 2,
  },
  pillTag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillTagText: {
    fontSize: 11,
    fontWeight: '800',
  },
  countBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  ridesHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  arrowCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  statBigValue: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  versionFooter: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 10,
  },
});
