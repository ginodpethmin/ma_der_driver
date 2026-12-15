import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenHeader, useScreenPalette } from '../components/driver/ScreenHeader';
import { PulseSkeleton } from '../components/driver/PulseSkeleton';
import { useDriverStore } from '../store/useDriverStore';
import { formatLak, formatShortDateTime } from '../utils/formatters';

/**
 * Driver referral hub to share personal invite codes, track referred friends, and apply codes.
 */
export const ReferFriendScreen: React.FC = () => {
  const palette = useScreenPalette();
  const referralSummary = useDriverStore((s) => s.referralSummary);
  const fetchDriverReferrals = useDriverStore((s) => s.fetchDriverReferrals);
  const applyReferralCode = useDriverStore((s) => s.applyReferralCode);

  const [loading, setLoading] = useState(!referralSummary);
  const [refreshing, setRefreshing] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [applying, setApplying] = useState(false);

  const loadReferrals = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!referralSummary) setLoading(true);
      try {
        await fetchDriverReferrals();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchDriverReferrals, referralSummary]
  );

  useEffect(() => {
    loadReferrals(false);
  }, [loadReferrals]);

  const handleShareInvite = async () => {
    const code = referralSummary?.referralCode;
    if (!code) return;
    const rewardText = formatLak(referralSummary?.rewardPerInviteLak ?? 100000);
    const target = referralSummary?.targetTripsPerInvite ?? 5;
    try {
      await Share.share({
        message: `Drive with Ma Der Driver in Laos! Use my referral code ${code} after signing in and complete ${target} trips so we unlock ${rewardText} in bonus rewards.`,
      });
    } catch {
      Alert.alert('Share Failed', 'Could not open the share sheet on this device.');
    }
  };

  const handleApplyCode = async () => {
    const trimmed = inviteCodeInput.trim().toUpperCase();
    if (!trimmed) {
      Alert.alert('Missing Code', 'Enter a referral code from another driver first.');
      return;
    }
    setApplying(true);
    try {
      const applied = await applyReferralCode(trimmed);
      setInviteCodeInput('');
      Alert.alert(
        'Referral Code Linked',
        `Code ${applied} has been applied. Complete ${referralSummary?.targetTripsPerInvite ?? 5} trips to unlock your friend's bonus!`
      );
    } catch (err: any) {
      Alert.alert(
        'Could Not Apply Code',
        err?.response?.data?.error || 'Verify the referral code and try again.'
      );
    } finally {
      setApplying(false);
    }
  };

  const rewardLak = referralSummary?.rewardPerInviteLak ?? 100000;
  const targetTrips = referralSummary?.targetTripsPerInvite ?? 5;
  const referrals = referralSummary?.referrals || [];

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="Refer a Friend"
        subtitle={`Earn ${formatLak(rewardLak)} per invited driver`}
        rightElement={
          <TouchableOpacity onPress={() => loadReferrals(true)} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={18} color={palette.icon} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadReferrals(true)}
            tintColor={palette.icon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading && !referralSummary ? (
          <View style={{ gap: 14 }}>
            <PulseSkeleton height={156} borderRadius={20} />
            <PulseSkeleton height={184} borderRadius={18} />
            <PulseSkeleton height={120} borderRadius={18} />
          </View>
        ) : (
          <>
            {/* Hero Promo Banner */}
            <View style={[styles.heroCard, { backgroundColor: palette.heroBg, borderColor: palette.border }]}>
              <View style={styles.heroHeaderRow}>
                <View style={styles.heroIconBadge}>
                  <Ionicons name="gift" size={24} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroTitle}>Invite Drivers, Earn {formatLak(rewardLak)}</Text>
                  <Text style={styles.heroSubtitle}>
                    When a friend applies your code and completes {targetTrips} trips, you unlock a{' '}
                    {formatLak(rewardLak)} bonus promotion.
                  </Text>
                </View>
              </View>

              <View style={styles.heroStatsRow}>
                <View style={styles.heroStatCol}>
                  <Text style={styles.heroStatVal}>{referralSummary?.invitedCount ?? 0}</Text>
                  <Text style={styles.heroStatLbl}>Friends Invited</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatCol}>
                  <Text style={styles.heroStatVal}>{referralSummary?.qualifiedCount ?? 0}</Text>
                  <Text style={styles.heroStatLbl}>Qualified</Text>
                </View>
                <View style={styles.heroDivider} />
                <View style={styles.heroStatCol}>
                  <Text style={styles.heroStatVal}>
                    {formatLak(referralSummary?.totalEarnedLak ?? 0)}
                  </Text>
                  <Text style={styles.heroStatLbl}>Earned</Text>
                </View>
              </View>
            </View>

            {/* Your Code Card */}
            <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <Text style={[styles.cardLabel, { color: palette.subtext }]}>YOUR REFERRAL CODE</Text>
              <View
                style={[
                  styles.codeBox,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <Text selectable style={[styles.codeText, { color: palette.text }]}>
                  {referralSummary?.referralCode || 'Generating...'}
                </Text>
                <Text style={[styles.codeHint, { color: palette.subtext }]}>
                  Long press code to copy
                </Text>
              </View>

              <TouchableOpacity
                onPress={handleShareInvite}
                style={[styles.shareBtn, { backgroundColor: palette.primary }]}
                activeOpacity={0.88}
              >
                <Ionicons name="share-social" size={18} color={palette.iconOnPrimary} />
                <Text style={[styles.shareBtnText, { color: palette.primaryText }]}>
                  Share Invite Code
                </Text>
              </TouchableOpacity>
            </View>

            {/* How It Works */}
            <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="sparkles" size={17} color={palette.icon} />
                <Text style={[styles.sectionTitle, { color: palette.text }]}>How it works</Text>
              </View>
              <Text style={[styles.stepLine, { color: palette.subtext }]}>
                1. Share your personal code with another driver in Vientiane.
              </Text>
              <Text style={[styles.stepLine, { color: palette.subtext }]}>
                2. They enter it under Refer a Friend before completing {targetTrips} rides.
              </Text>
              <Text style={[styles.stepLine, { color: palette.subtext }]}>
                3. Claim your unlocked {formatLak(rewardLak)} reward directly inside Opportunities & Earnings.
              </Text>
            </View>

            {/* Apply Friend's Code */}
            <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="person-add" size={17} color={palette.icon} />
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Have a Friend&apos;s Code?
                </Text>
              </View>

              {referralSummary?.appliedCode ? (
                <View style={[styles.appliedBanner, { backgroundColor: palette.cardMuted }]}>
                  <Ionicons name="checkmark-circle" size={18} color={palette.icon} />
                  <Text style={[styles.appliedText, { color: palette.text }]}>
                    Linked to referral code {referralSummary.appliedCode}
                  </Text>
                </View>
              ) : (
                <View style={styles.applyRow}>
                  <TextInput
                    value={inviteCodeInput}
                    onChangeText={setInviteCodeInput}
                    placeholder="e.g. MD-002140"
                    placeholderTextColor={palette.subtext}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    style={[
                      styles.codeInput,
                      {
                        backgroundColor: palette.cardMuted,
                        borderColor: palette.border,
                        color: palette.text,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    onPress={handleApplyCode}
                    disabled={applying}
                    style={[styles.applyBtn, { backgroundColor: palette.primary }]}
                    activeOpacity={0.88}
                  >
                    {applying ? (
                      <ActivityIndicator size="small" color={palette.primaryText} />
                    ) : (
                      <Text style={[styles.applyBtnText, { color: palette.primaryText }]}>
                        Apply
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Invited Drivers List */}
            <Text style={[styles.listHeading, { color: palette.text }]}>Invited Friends</Text>
            {referrals.length === 0 ? (
              <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Text style={[styles.emptyText, { color: palette.subtext }]}>
                  No drivers invited yet. Share your code above to start earning referral bonuses.
                </Text>
              </View>
            ) : (
              referrals.map((item) => {
                const isDone = item.status === 'REWARDED' || item.status === 'QUALIFIED';
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.refRowCard,
                      { backgroundColor: palette.card, borderColor: palette.border },
                    ]}
                  >
                    <View style={[styles.refIcon, { backgroundColor: palette.cardMuted }]}>
                      <Ionicons
                        name={isDone ? 'checkmark-circle' : 'time'}
                        size={18}
                        color={palette.icon}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.refName, { color: palette.text }]}>{item.refereeName}</Text>
                      <Text style={[styles.refMeta, { color: palette.subtext }]}>
                        {item.refereeCompletedTrips} / {item.targetTrips} trips ·{' '}
                        {formatShortDateTime(item.createdAt)}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.refStatus,
                        { color: isDone ? palette.text : palette.subtext },
                      ]}
                    >
                      {isDone ? `+${formatLak(item.rewardLak)}` : item.status}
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
  scrollContent: { padding: 16, gap: 14, paddingBottom: 42 },
  centerBox: { padding: 40, alignItems: 'center' },
  heroCard: { borderRadius: 20, padding: 18, borderWidth: 1, gap: 16 },
  heroHeaderRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  heroIconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroSubtitle: { fontSize: 12, color: '#CBD5E1', marginTop: 3, lineHeight: 17 },
  heroStatsRow: {
    flexDirection: 'row',
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.14)',
  },
  heroStatCol: { flex: 1, alignItems: 'center' },
  heroStatVal: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroStatLbl: { fontSize: 11, fontWeight: '600', color: '#94A3B8', marginTop: 2 },
  heroDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.14)' },
  card: { borderRadius: 18, padding: 16, borderWidth: 1, gap: 10 },
  cardLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  codeBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 4,
  },
  codeText: { fontSize: 26, fontWeight: '800', letterSpacing: 2 },
  codeHint: { fontSize: 11, fontWeight: '500' },
  shareBtn: {
    height: 56,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareBtnText: { fontSize: 16, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  stepLine: { fontSize: 13, lineHeight: 19, fontWeight: '500' },
  applyRow: { flexDirection: 'row', gap: 8 },
  codeInput: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '700',
  },
  applyBtn: {
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: { fontSize: 14, fontWeight: '800' },
  appliedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
  },
  appliedText: { fontSize: 13, fontWeight: '700' },
  listHeading: { fontSize: 16, fontWeight: '800', marginTop: 2 },
  emptyText: { fontSize: 13, textAlign: 'center', fontWeight: '500' },
  refRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  refIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refName: { fontSize: 14, fontWeight: '700' },
  refMeta: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  refStatus: { fontSize: 13, fontWeight: '800' },
});
