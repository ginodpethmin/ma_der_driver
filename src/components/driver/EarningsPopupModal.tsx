import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_FONTS } from '../../constants/typography';
import { useDriverStore } from '../../store/useDriverStore';
import { formatShortDateTime } from '../../utils/formatters';
import { useScreenPalette } from './ScreenHeader';

interface EarningsPopupModalProps {
  visible: boolean;
  onClose: () => void;
}

function formatLakCardAmount(value: number | null | undefined): string {
  const num = Number(value || 0);
  const safe = Number.isFinite(num) ? num : 0;
  return `LAK ${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatTripsLabel(count: number): string {
  if (!count || count <= 0) return 'No trips yet';
  return count === 1 ? '1 trip' : `${count} trips`;
}

/**
 * Top-anchored floating popup summary opened from the home screen earnings pill,
 * displaying today's total, quick privacy toggle, last completed trip, and weekly summary.
 */
export const EarningsPopupModal: React.FC<EarningsPopupModalProps> = ({
  visible,
  onClose,
}) => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const palette = useScreenPalette();

  const dailyEarningsLak = useDriverStore((s) => s.dailyEarningsLak);
  const earningsSummary = useDriverStore((s) => s.earningsSummary);
  const showEarningsPrivacy = useDriverStore((s) => s.showEarningsPrivacy);
  const toggleEarningsPrivacy = useDriverStore((s) => s.toggleEarningsPrivacy);
  const fetchDriverEarnings = useDriverStore((s) => s.fetchDriverEarnings);

  useEffect(() => {
    if (visible) {
      fetchDriverEarnings().catch(() => {});
    }
  }, [visible, fetchDriverEarnings]);

  const todayTotal = earningsSummary?.todayEarningsLak ?? dailyEarningsLak ?? 0;
  const todayTrips = earningsSummary?.todayTrips ?? 0;
  const weekTotal = earningsSummary?.weekEarningsLak ?? 0;
  const weekTrips = earningsSummary?.weekTrips ?? 0;

  const fallbackPayoutTrip = earningsSummary?.recentPayouts?.find((p) => p.kind === 'TRIP');
  const lastTripFare = earningsSummary?.lastTrip?.fareLak ?? fallbackPayoutTrip?.amountLak ?? 0;
  const lastTripSubtitle = earningsSummary?.lastTrip
    ? earningsSummary.lastTrip.dropoffAddress ||
      formatShortDateTime(earningsSummary.lastTrip.completedAt)
    : fallbackPayoutTrip
      ? fallbackPayoutTrip.title
      : 'No trips yet';

  const openEarnings = () => {
    onClose();
    setTimeout(() => {
      router.navigate('/earnings');
    }, 60);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.backdrop, { paddingTop: Math.max(insets.top + 8, 22) }]}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View
              style={[
                styles.sheetCard,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              {/* Top Row: Eye Toggle | Today | Cross Button */}
              <View style={styles.topRow}>
                <TouchableOpacity
                  onPress={toggleEarningsPrivacy}
                  style={styles.eyeButton}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={showEarningsPrivacy ? 'Hide earnings' : 'Show earnings'}
                >
                  <Ionicons
                    name={showEarningsPrivacy ? 'eye' : 'eye-off'}
                    size={22}
                    color={palette.icon}
                  />
                </TouchableOpacity>

                <Text style={[styles.todayHeading, { color: palette.text }]}>Today</Text>

                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeCircle, { backgroundColor: palette.cardMuted }]}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="Close earnings summary"
                >
                  <Ionicons name="close" size={20} color={palette.icon} />
                </TouchableOpacity>
              </View>

              {/* Center Earnings Figure (tapping anywhere opens /earnings) */}
              <TouchableOpacity
                onPress={openEarnings}
                style={styles.centerSection}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Open full earnings summary"
              >
                <Text style={[styles.bigAmount, { color: palette.text }]}>
                  {showEarningsPrivacy ? formatLakCardAmount(todayTotal) : 'LAK ••••••'}
                </Text>
                <Text style={[styles.tripsSubtext, { color: palette.subtext }]}>
                  {formatTripsLabel(todayTrips)}
                </Text>

                <View
                  style={[
                    styles.weeklyPill,
                    { backgroundColor: palette.cardMuted, borderColor: palette.borderStrong },
                  ]}
                >
                  <Text style={[styles.weeklyPillText, { color: palette.text }]}>
                    Weekly Summary
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={palette.iconMuted} />
                </View>
              </TouchableOpacity>

              {/* Bottom Two Sub-Cards: Last Trip & Weekly Summary (both open /earnings) */}
              <View style={styles.subCardsRow}>
                <TouchableOpacity
                  onPress={openEarnings}
                  style={[
                    styles.subCard,
                    { backgroundColor: palette.cardMuted, borderColor: palette.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <View style={styles.subCardHeader}>
                    <Text style={[styles.subCardTitle, { color: palette.subtext }]}>
                      Last trip
                    </Text>
                    <Ionicons name="navigate" size={16} color={palette.icon} />
                  </View>
                  <Text
                    style={[styles.subCardAmount, { color: palette.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {showEarningsPrivacy ? formatLakCardAmount(lastTripFare) : 'LAK ••••'}
                  </Text>
                  <Text style={[styles.subCardMeta, { color: palette.subtext }]} numberOfLines={1}>
                    {lastTripSubtitle}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={openEarnings}
                  style={[
                    styles.subCard,
                    { backgroundColor: palette.cardMuted, borderColor: palette.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <View style={styles.subCardHeader}>
                    <Text style={[styles.subCardTitle, { color: palette.subtext }]}>
                      Weekly summary
                    </Text>
                    <Ionicons name="trending-up" size={16} color={palette.icon} />
                  </View>
                  <Text
                    style={[styles.subCardAmount, { color: palette.text }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {showEarningsPrivacy ? formatLakCardAmount(weekTotal) : 'LAK ••••'}
                  </Text>
                  <Text style={[styles.subCardMeta, { color: palette.subtext }]} numberOfLines={1}>
                    {formatTripsLabel(weekTrips)} this week
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    paddingHorizontal: 14,
  },
  sheetCard: {
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyeButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayHeading: {
    fontSize: 19,
    fontFamily: APP_FONTS.gevora,
    letterSpacing: -0.2,
  },
  closeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerSection: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 20,
  },
  bigAmount: {
    fontSize: 38,
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  tripsSubtext: {
    fontSize: 16,
    fontWeight: '500',
    marginTop: 4,
  },
  weeklyPill: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  weeklyPillText: {
    fontSize: 14,
    fontWeight: '600',
  },
  subCardsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  subCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 5,
  },
  subCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subCardTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  subCardAmount: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  subCardMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
});
