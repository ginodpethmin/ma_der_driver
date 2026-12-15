import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { DriverPromotion, DriverQuest } from '../types';
import { formatLak, formatShortDateTime, formatTimeRemaining } from '../utils/formatters';

type OpportunitiesTab = 'QUESTS' | 'PROMOTIONS' | 'SCORE';

/**
 * Driver Score, Daily/Weekly Quest Challenges, and Unlocked Promotion Vault screen.
 */
export const OpportunitiesQuestsScreen: React.FC = () => {
  const palette = useScreenPalette();
  const questsSummary = useDriverStore((s) => s.questsSummary);
  const fetchDriverQuests = useDriverStore((s) => s.fetchDriverQuests);
  const claimPromotion = useDriverStore((s) => s.claimPromotion);

  const [tab, setTab] = useState<OpportunitiesTab>('QUESTS');
  const [loading, setLoading] = useState(!questsSummary);
  const [refreshing, setRefreshing] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const loadQuests = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!questsSummary) setLoading(true);
      try {
        await fetchDriverQuests();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchDriverQuests, questsSummary]
  );

  useEffect(() => {
    loadQuests(false);
  }, [loadQuests]);

  const handleClaimPromo = async (promo: DriverPromotion) => {
    setClaimingId(promo.id);
    try {
      const updated = await claimPromotion(promo.id);
      if (updated?.promoType === 'COMMISSION_WAIVER') {
        Alert.alert(
          'Pass Activated',
          'Your 0% Platform Commission Pass is now active for the next 24 hours!'
        );
      } else {
        Alert.alert(
          'Bonus Added to Earnings',
          `${formatLak(promo.bonusAmountLak)} has been credited to your Earnings!`
        );
      }
    } catch (err: any) {
      Alert.alert(
        'Unable to Claim',
        err?.response?.data?.error || 'Could not claim this promotion right now.'
      );
    } finally {
      setClaimingId(null);
    }
  };

  const renderQuestCard = (q: DriverQuest) => {
    const progressPct = Math.min(100, Math.round((q.completedTrips / q.targetTrips) * 100));
    const isCompleted = q.status === 'COMPLETED';

    return (
      <View
        key={q.id}
        style={[
          styles.questCard,
          { backgroundColor: palette.card, borderColor: isCompleted ? palette.borderStrong : palette.border },
        ]}
      >
        <View style={styles.questTopRow}>
          <View style={[styles.cadencePill, { backgroundColor: palette.cardMuted }]}>
            <Ionicons name="flame" size={12} color={palette.icon} />
            <Text style={[styles.cadenceText, { color: palette.text }]}>{q.cadence}</Text>
          </View>
          <View style={styles.timerRow}>
            <Ionicons name="time" size={12} color={palette.iconMuted} />
            <Text style={[styles.timerText, { color: palette.subtext }]}>
              {isCompleted ? 'Completed' : formatTimeRemaining(q.endsAt)}
            </Text>
          </View>
        </View>

        <Text style={[styles.questTitle, { color: palette.text }]}>{q.title}</Text>
        <Text style={[styles.questDesc, { color: palette.subtext }]}>{q.description}</Text>

        {/* Progress Bar */}
        <View style={styles.progressHeader}>
          <Text style={[styles.progressCount, { color: palette.text }]}>
            {Math.min(q.completedTrips, q.targetTrips)} / {q.targetTrips} trips
          </Text>
          <Text style={[styles.progressPct, { color: palette.text }]}>{progressPct}%</Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: palette.cardMuted }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${progressPct}%`,
                backgroundColor: palette.isDark ? '#FFFFFF' : isCompleted ? palette.success : '#0F172A',
              },
            ]}
          />
        </View>

        {/* Rewards Footer */}
        <View style={[styles.rewardFooter, { borderTopColor: palette.border }]}>
          <View style={[styles.rewardTag, { backgroundColor: palette.cardMuted }]}>
            <Ionicons name="gift" size={13} color={palette.icon} />
            <Text style={[styles.rewardTagText, { color: palette.text }]}>{q.promoTitle}</Text>
          </View>
          <View style={[styles.rewardTag, { backgroundColor: palette.cardMuted }]}>
            <Ionicons name="sparkles" size={13} color={palette.icon} />
            <Text style={[styles.rewardTagText, { color: palette.text }]}>
              +{q.scorePointsReward} pts
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderPromotionCard = (promo: DriverPromotion) => {
    const isUnlocked = promo.status === 'UNLOCKED';
    const isActive = promo.status === 'ACTIVE';
    const isClaimed = promo.status === 'CLAIMED';

    return (
      <View
        key={promo.id}
        style={[
          styles.promoCard,
          { backgroundColor: palette.card, borderColor: isUnlocked ? palette.borderStrong : palette.border },
        ]}
      >
        <View style={styles.promoHeaderRow}>
          <View style={[styles.promoIconBox, { backgroundColor: palette.cardMuted }]}>
            <Ionicons name="gift" size={20} color={palette.icon} />
          </View>
          <View style={styles.promoTextCol}>
            <Text style={[styles.promoTitle, { color: palette.text }]}>{promo.title}</Text>
            <Text style={[styles.promoDesc, { color: palette.subtext }]}>{promo.description}</Text>
          </View>
          <View style={[styles.promoStatusPill, { backgroundColor: palette.cardMuted }]}>
            <Text style={[styles.promoStatusText, { color: palette.text }]}>{promo.status}</Text>
          </View>
        </View>

        <View style={styles.promoMetaRow}>
          <Text style={[styles.promoMetaText, { color: palette.subtext }]}>
            Unlocked {formatShortDateTime(promo.unlockedAt)}
          </Text>
          {isActive && promo.expiresAt ? (
            <Text style={[styles.promoMetaText, { color: palette.text }]}>
              {formatTimeRemaining(promo.expiresAt)}
            </Text>
          ) : null}
          {isClaimed && promo.claimedAt ? (
            <Text style={[styles.promoMetaText, { color: palette.subtext }]}>
              Claimed {formatShortDateTime(promo.claimedAt)}
            </Text>
          ) : null}
        </View>

        {isUnlocked ? (
          <TouchableOpacity
            onPress={() => handleClaimPromo(promo)}
            disabled={claimingId === promo.id}
            style={[styles.claimBtn, { backgroundColor: palette.primary }]}
            activeOpacity={0.88}
          >
            {claimingId === promo.id ? (
              <ActivityIndicator color={palette.primaryText} size="small" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={17} color={palette.iconOnPrimary} />
                <Text style={[styles.claimBtnText, { color: palette.primaryText }]}>
                  {promo.promoType === 'COMMISSION_WAIVER'
                    ? 'Activate 24h Pass'
                    : `Claim ${formatLak(promo.bonusAmountLak)}`}
                </Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const quests = questsSummary?.activeQuests || [];
  const promotions = questsSummary?.promotions || [];
  const scoreEvents = questsSummary?.recentScoreEvents || [];
  const unlockedCount = questsSummary?.unlockedPromosCount || 0;

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="Opportunities & Quests"
        subtitle="Complete targets to unlock promotions"
        rightElement={
          <TouchableOpacity onPress={() => loadQuests(true)} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={18} color={palette.icon} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadQuests(true)}
            tintColor={palette.icon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Driver Score Hero Card */}
        <View style={[styles.heroCard, { backgroundColor: palette.heroBg, borderColor: palette.border }]}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroLabel}>DRIVER SCORE</Text>
              <Text style={styles.heroScore}>
                {questsSummary?.totalScorePoints ?? 0}{' '}
                <Text style={styles.heroPtsUnit}>pts</Text>
              </Text>
            </View>
            <View style={styles.trophyBadge}>
              <Ionicons name="trophy" size={24} color="#FFFFFF" />
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatVal}>{questsSummary?.todayCompletedTrips ?? 0}</Text>
              <Text style={styles.heroStatLbl}>Today Trips</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatVal}>{questsSummary?.weekCompletedTrips ?? 0}</Text>
              <Text style={styles.heroStatLbl}>Week Trips</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatVal}>{unlockedCount}</Text>
              <Text style={styles.heroStatLbl}>Ready Rewards</Text>
            </View>
          </View>
        </View>

        {/* Tabs */}
        <View style={[styles.tabRow, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
          {(
            [
              { key: 'QUESTS', label: 'Challenges' },
              { key: 'PROMOTIONS', label: unlockedCount > 0 ? `Rewards (${unlockedCount})` : 'Rewards' },
              { key: 'SCORE', label: 'Score Log' },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                onPress={() => setTab(item.key)}
                style={[
                  styles.tabBtn,
                  active ? { backgroundColor: palette.primary } : undefined,
                ]}
              >
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: active ? palette.primaryText : palette.subtext },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <View style={{ gap: 12 }}>
            <PulseSkeleton height={138} borderRadius={18} />
            <PulseSkeleton height={138} borderRadius={18} />
            <PulseSkeleton height={120} borderRadius={18} />
          </View>
        ) : null}

        {!loading && tab === 'QUESTS' ? (
          quests.length > 0 ? (
            quests.map(renderQuestCard)
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="locate" size={40} color={palette.iconMuted} />
              <Text style={[styles.emptyText, { color: palette.subtext }]}>
                No active quests available right now.
              </Text>
            </View>
          )
        ) : null}

        {!loading && tab === 'PROMOTIONS' ? (
          promotions.length > 0 ? (
            promotions.map(renderPromotionCard)
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="gift" size={40} color={palette.iconMuted} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>No promotions unlocked yet</Text>
              <Text style={[styles.emptyText, { color: palette.subtext }]}>
                Complete Daily or Weekly trip targets to unlock bonus cash and 0% commission passes.
              </Text>
            </View>
          )
        ) : null}

        {!loading && tab === 'SCORE' ? (
          scoreEvents.length > 0 ? (
            scoreEvents.map((ev) => (
              <View
                key={ev.id}
                style={[
                  styles.scoreRowCard,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <View style={[styles.scoreIconBox, { backgroundColor: palette.cardMuted }]}>
                  <Ionicons name="ribbon" size={18} color={palette.icon} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.scoreDesc, { color: palette.text }]}>{ev.description}</Text>
                  <Text style={[styles.scoreDate, { color: palette.subtext }]}>
                    {formatShortDateTime(ev.createdAt)}
                  </Text>
                </View>
                <Text style={[styles.scorePoints, { color: palette.text }]}>+{ev.points}</Text>
              </View>
            ))
          ) : (
            <View style={styles.emptyBox}>
              <Ionicons name="sparkles" size={40} color={palette.iconMuted} />
              <Text style={[styles.emptyText, { color: palette.subtext }]}>
                Complete rides and quests to earn Driver Score points (+10 per completed trip).
              </Text>
            </View>
          )
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  refreshBtn: { padding: 6 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 42 },
  heroCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLabel: { fontSize: 11, fontWeight: '800', color: '#9E9E9E', letterSpacing: 1 },
  heroScore: { fontSize: 34, fontWeight: '900', color: '#FFFFFF', marginTop: 4 },
  heroPtsUnit: { fontSize: 16, fontWeight: '700', color: '#9E9E9E' },
  trophyBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStatsRow: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  heroStatItem: { flex: 1, alignItems: 'center' },
  heroStatVal: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  heroStatLbl: { fontSize: 11, fontWeight: '600', color: '#CBD5E1', marginTop: 2 },
  heroStatDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.14)' },
  tabRow: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnText: { fontSize: 13, fontWeight: '800' },
  questCard: { borderRadius: 18, padding: 16, borderWidth: 1.5, gap: 8 },
  questTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cadencePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  cadenceText: { fontSize: 11, fontWeight: '800' },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timerText: { fontSize: 12, fontWeight: '600' },
  questTitle: { fontSize: 17, fontWeight: '800', marginTop: 2 },
  questDesc: { fontSize: 13, fontWeight: '500' },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  progressCount: { fontSize: 13, fontWeight: '800' },
  progressPct: { fontSize: 13, fontWeight: '800' },
  progressTrack: { height: 9, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  rewardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
  },
  rewardTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  rewardTagText: { fontSize: 12, fontWeight: '800' },
  promoCard: { borderRadius: 18, padding: 16, borderWidth: 1.5, gap: 10 },
  promoHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  promoIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(16,185,129,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoTextCol: { flex: 1 },
  promoTitle: { fontSize: 15, fontWeight: '800' },
  promoDesc: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  promoStatusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  promoStatusText: { fontSize: 11, fontWeight: '800' },
  promoMetaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  promoMetaText: { fontSize: 12, fontWeight: '600' },
  claimBtn: {
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  claimBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  scoreRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  scoreIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreDesc: { fontSize: 14, fontWeight: '700' },
  scoreDate: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  scorePoints: { fontSize: 16, fontWeight: '900' },
  emptyBox: { alignItems: 'center', padding: 34, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  emptyText: { fontSize: 13, textAlign: 'center', fontWeight: '500' },
});
