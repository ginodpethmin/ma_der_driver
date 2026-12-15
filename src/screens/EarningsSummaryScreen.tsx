import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { PulseSkeleton } from '../components/driver/PulseSkeleton';
import { ScreenHeader, useScreenPalette } from '../components/driver/ScreenHeader';
import { useDriverStore } from '../store/useDriverStore';
import {
  formatCommissionLockDetails,
  formatLak,
  formatShortDateTime,
  formatTimeRemaining,
} from '../utils/formatters';

/**
 * Displays daily, weekly, and lifetime LAK earnings broken down into trip fares vs quest bonuses.
 */
export const EarningsSummaryScreen: React.FC = () => {
  const router = useRouter();
  const palette = useScreenPalette();
  const earningsSummary = useDriverStore((s) => s.earningsSummary);
  const fetchDriverEarnings = useDriverStore((s) => s.fetchDriverEarnings);

  const [loading, setLoading] = useState(!earningsSummary);
  const [refreshing, setRefreshing] = useState(false);

  const loadEarnings = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!earningsSummary) setLoading(true);
      try {
        await fetchDriverEarnings();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchDriverEarnings, earningsSummary]
  );

  useEffect(() => {
    loadEarnings(false);
  }, [loadEarnings]);

  const todayTotal = earningsSummary?.todayEarningsLak ?? 0;
  const todayFares = earningsSummary?.todayTripsEarningsLak ?? 0;
  const todayBonus = earningsSummary?.todayBonusLak ?? 0;
  const pendingBonus = earningsSummary?.pendingBonusLak ?? 0;
  const waiverUntil = earningsSummary?.activeCommissionWaiverUntil;
  const commissionOwed = earningsSummary?.commissionAccount?.owedLak ?? 0;
  const commissionLocked =
    earningsSummary?.commissionAccount?.accountStatus === 'LOCKED_COMMISSION' ||
    earningsSummary?.commissionAccount?.accountStatus === 'SUSPENDED_ADMIN';
  const commissionLockDetails = commissionLocked
    ? formatCommissionLockDetails(earningsSummary?.commissionAccount)
    : null;
  const payouts = earningsSummary?.recentPayouts || [];

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="Earnings & Payouts"
        subtitle="Base trip fares + quest bonuses (LAK)"
        rightElement={
          <TouchableOpacity onPress={() => loadEarnings(true)} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={20} color={palette.icon} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadEarnings(true)}
            tintColor={palette.icon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading && !earningsSummary ? (
          <View style={{ gap: 14 }}>
            <PulseSkeleton height={180} borderRadius={18} />
            <PulseSkeleton height={110} borderRadius={16} />
            <PulseSkeleton height={74} borderRadius={14} />
          </View>
        ) : (
          <>
            {/* Today Hero Summary Card */}
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: palette.heroBg,
                  borderColor: palette.borderStrong,
                  borderWidth: palette.isDark ? 1 : 0,
                },
              ]}
            >
              <Text style={[styles.heroOverline, { color: palette.heroSubtext }]}>
                TODAY&apos;S TOTAL EARNINGS
              </Text>
              <Text style={styles.heroAmount}>{formatLak(todayTotal)}</Text>
              <Text style={[styles.heroTrips, { color: palette.heroSubtext }]}>
                {earningsSummary?.todayTrips ?? 0} completed trips today
              </Text>

              <View style={styles.breakdownRow}>
                <View style={styles.breakdownCol}>
                  <Text style={[styles.breakdownLabel, { color: palette.heroSubtext }]}>
                    Trip Fares
                  </Text>
                  <Text style={styles.breakdownVal}>{formatLak(todayFares)}</Text>
                </View>
                <View style={styles.breakdownDivider} />
                <View style={styles.breakdownCol}>
                  <Text style={[styles.breakdownLabel, { color: palette.heroSubtext }]}>
                    Claimed Bonuses
                  </Text>
                  <Text style={styles.breakdownVal}>+{formatLak(todayBonus)}</Text>
                </View>
              </View>
            </View>

            {/* 8% Platform Commission Settlement Card */}
            <TouchableOpacity
              onPress={() => router.push('/commission')}
              style={[
                styles.bannerCard,
                {
                  backgroundColor: commissionLocked ? 'rgba(239,68,68,0.14)' : palette.cardMuted,
                  borderColor: commissionLocked ? '#ef4444' : palette.borderStrong,
                },
              ]}
              activeOpacity={0.85}
            >
              <Ionicons
                name={commissionLocked ? 'lock-closed' : 'qr-code'}
                size={22}
                color={commissionLocked ? '#ef4444' : palette.icon}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.bannerTitle, { color: palette.text }]}>
                  {commissionLockDetails
                    ? commissionLockDetails.title
                    : commissionOwed > 0
                      ? `8% Commission Due: ${formatLak(commissionOwed)}`
                      : '8% Commission & BCEL / LDB QR'}
                </Text>
                <Text style={[styles.bannerSub, { color: palette.subtext }]}>
                  {commissionLockDetails
                    ? commissionLockDetails.reason
                    : commissionOwed > 0
                      ? `Pay remaining ${formatLak(commissionOwed)} via BCEL/LDB QR before lock deadline`
                      : 'View ledger or settle balance early before lock deadline'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.iconMuted} />
            </TouchableOpacity>

            {/* Active 0% Commission Pass Banner */}
            {waiverUntil ? (
              <View
                style={[
                  styles.bannerCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.borderStrong },
                ]}
              >
                <Ionicons name="shield-checkmark" size={22} color={palette.icon} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.bannerTitle, { color: palette.text }]}>
                    0% Commission Pass Active
                  </Text>
                  <Text style={[styles.bannerSub, { color: palette.subtext }]}>
                    Keep 100% of ride fares ({formatTimeRemaining(waiverUntil)})
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Pending Claimable Bonus Banner */}
            {pendingBonus > 0 ? (
              <TouchableOpacity
                onPress={() => router.push('/opportunities')}
                style={[
                  styles.bannerCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.borderStrong },
                ]}
                activeOpacity={0.85}
              >
                <Ionicons name="gift" size={22} color={palette.icon} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.bannerTitle, { color: palette.text }]}>
                    {formatLak(pendingBonus)} Ready to Claim
                  </Text>
                  <Text style={[styles.bannerSub, { color: palette.subtext }]}>
                    Tap to claim unlocked quest rewards into your earnings
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={palette.iconMuted} />
              </TouchableOpacity>
            ) : null}

            {/* Week & All-Time Grid */}
            <View style={styles.gridRow}>
              <View
                style={[
                  styles.gridCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <View style={styles.gridTop}>
                  <Ionicons name="trending-up" size={16} color={palette.icon} />
                  <Text style={[styles.gridLabel, { color: palette.subtext }]}>Last 7 Days</Text>
                </View>
                <Text style={[styles.gridVal, { color: palette.text }]}>
                  {formatLak(earningsSummary?.weekEarningsLak ?? 0)}
                </Text>
                <Text style={[styles.gridMeta, { color: palette.subtext }]}>
                  {earningsSummary?.weekTrips ?? 0} trips
                </Text>
              </View>

              <View
                style={[
                  styles.gridCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <View style={styles.gridTop}>
                  <Ionicons name="cash" size={16} color={palette.icon} />
                  <Text style={[styles.gridLabel, { color: palette.subtext }]}>All-Time Total</Text>
                </View>
                <Text style={[styles.gridVal, { color: palette.text }]}>
                  {formatLak(earningsSummary?.totalEarningsLak ?? 0)}
                </Text>
                <Text style={[styles.gridMeta, { color: palette.subtext }]}>
                  {earningsSummary?.totalTrips ?? 0} trips · +
                  {formatLak(earningsSummary?.bonusEarningsLak ?? 0)} bonus
                </Text>
              </View>
            </View>

            {/* Recent Payouts Header */}
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>Recent Payouts</Text>
              <TouchableOpacity
                onPress={() => router.push('/activity')}
                style={styles.allHistoryBtn}
              >
                <Ionicons name="time" size={15} color={palette.icon} />
                <Text style={[styles.allHistoryText, { color: palette.text }]}>Full Activity</Text>
              </TouchableOpacity>
            </View>

            {payouts.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.emptyText, { color: palette.subtext }]}>
                  Complete trips or claim quest bonuses to see itemized payouts here.
                </Text>
              </View>
            ) : (
              payouts.map((item) => {
                const isBonus = item.kind === 'PROMO_BONUS';
                return (
                  <View
                    key={`${item.kind}-${item.id}`}
                    style={[
                      styles.payoutRow,
                      { backgroundColor: palette.card, borderColor: palette.border },
                    ]}
                  >
                    <View style={[styles.payoutIcon, { backgroundColor: palette.cardMuted }]}>
                      <Ionicons
                        name={isBonus ? 'gift' : 'cash'}
                        size={18}
                        color={palette.icon}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.payoutTitle, { color: palette.text }]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={[styles.payoutSub, { color: palette.subtext }]} numberOfLines={1}>
                        {item.subtitle} · {formatShortDateTime(item.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.payoutAmount, { color: palette.text }]}>
                      +{formatLak(item.amountLak)}
                    </Text>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  refreshBtn: { padding: 6 },
  scrollContent: { padding: 20, gap: 14, paddingBottom: 42 },
  heroCard: { borderRadius: 20, padding: 20 },
  heroOverline: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  heroAmount: { fontSize: 34, fontWeight: '800', color: '#FFFFFF', marginTop: 6 },
  heroTrips: { fontSize: 13, fontWeight: '500', marginTop: 4 },
  breakdownRow: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  breakdownCol: { flex: 1 },
  breakdownLabel: { fontSize: 11, fontWeight: '500' },
  breakdownVal: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginTop: 3 },
  breakdownDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginHorizontal: 14 },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
  },
  bannerTitle: { fontSize: 15, fontWeight: '700' },
  bannerSub: { fontSize: 12, fontWeight: '400', marginTop: 2 },
  gridRow: { flexDirection: 'row', gap: 10 },
  gridCard: { flex: 1, borderRadius: 16, padding: 14, borderWidth: 1, gap: 5 },
  gridTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gridLabel: { fontSize: 12, fontWeight: '600' },
  gridVal: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  gridMeta: { fontSize: 11, fontWeight: '500' },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  allHistoryBtn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  allHistoryText: { fontSize: 13, fontWeight: '600' },
  payoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  payoutIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payoutTitle: { fontSize: 15, fontWeight: '600' },
  payoutSub: { fontSize: 12, fontWeight: '400', marginTop: 2 },
  payoutAmount: { fontSize: 15, fontWeight: '800' },
  emptyCard: { borderRadius: 16, padding: 20, borderWidth: 1, alignItems: 'center' },
  emptyText: { fontSize: 13, fontWeight: '500', textAlign: 'center' },
});
