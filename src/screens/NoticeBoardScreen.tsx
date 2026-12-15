import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenHeader, useScreenPalette } from '../components/driver/ScreenHeader';
import { useDriverStore } from '../store/useDriverStore';
import { formatLak, formatShortDateTime, formatTimeRemaining } from '../utils/formatters';

type InboxFilter = 'ALL' | 'NOTIFICATIONS' | 'NOTICES';

interface FeedItem {
  id: string;
  kind: 'NOTIFICATION' | 'NOTICE';
  category: string;
  timeLabel: string;
  title: string;
  body: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  route?: Href;
  ctaLabel?: string;
  unread?: boolean;
}

const STATIC_UPDATES: FeedItem[] = [
  {
    id: 'app-quests-v1',
    kind: 'NOTICE',
    category: 'APP UPDATE',
    timeLabel: 'New',
    title: 'Driver Score & Quest Challenges Live',
    body: 'Earn +10 Driver Score points per completed trip (+5 bonus for 5-star ratings) to unlock instant LAK cash bonuses and 0% Commission Passes.',
    icon: 'sparkles',
    route: '/opportunities',
    ctaLabel: 'Open Quests',
  },
  {
    id: 'vientiane-peaks',
    kind: 'NOTICE',
    category: 'DEMAND GUIDE',
    timeLabel: 'Daily',
    title: 'Vientiane High-Demand Windows',
    body: 'Peak trip requests occur around Morning Commute (07:00–09:30 AM near Morning Market & Wattay Airport) and Evening Rush (04:30–07:30 PM along Lane Xang Ave & Patuxai).',
    icon: 'trending-up',
  },
  {
    id: 'airport-staging',
    kind: 'NOTICE',
    category: 'OPERATIONS',
    timeLabel: 'Policy',
    title: 'Wattay International Airport Pickups',
    body: 'Wait inside the designated curbside holding zone for arrivals and confirm your rider’s terminal gate via in-app chat.',
    icon: 'location',
  },
  {
    id: 'safety-protocol',
    kind: 'NOTICE',
    category: 'SAFETY',
    timeLabel: 'Standard',
    title: 'Emergency SOS & Fare Transparency',
    body: 'All trip fares and bonuses settle in Lao Kip (LAK). Keep your vehicle plate current in Profile Settings so riders spot you quickly.',
    icon: 'shield-checkmark',
  },
];

/**
 * Unified Notifications, App Updates & Partner Notices hub opened from the top-right bell icon.
 */
export const NoticeBoardScreen: React.FC = () => {
  const router = useRouter();
  const palette = useScreenPalette();

  const questsSummary = useDriverStore((s) => s.questsSummary);
  const earningsSummary = useDriverStore((s) => s.earningsSummary);
  const referralSummary = useDriverStore((s) => s.referralSummary);
  const adminNotifications = useDriverStore((s) => s.adminNotifications);
  const fetchDriverQuests = useDriverStore((s) => s.fetchDriverQuests);
  const fetchDriverEarnings = useDriverStore((s) => s.fetchDriverEarnings);
  const fetchDriverReferrals = useDriverStore((s) => s.fetchDriverReferrals);
  const fetchAdminNotifications = useDriverStore((s) => s.fetchAdminNotifications);
  const markAdminNotificationsRead = useDriverStore((s) => s.markAdminNotificationsRead);

  const [filter, setFilter] = useState<InboxFilter>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [readIds, setReadIds] = useState<Record<string, boolean>>({});

  const refreshAll = useCallback(
    async (isPull = false) => {
      if (isPull) setRefreshing(true);
      try {
        await Promise.all([
          fetchDriverQuests().catch(() => {}),
          fetchDriverEarnings().catch(() => {}),
          fetchDriverReferrals().catch(() => {}),
          fetchAdminNotifications().catch(() => {}),
        ]);
      } finally {
        setRefreshing(false);
      }
    },
    [fetchDriverQuests, fetchDriverEarnings, fetchDriverReferrals, fetchAdminNotifications]
  );

  useEffect(() => {
    refreshAll(false);
    markAdminNotificationsRead();
  }, [refreshAll, markAdminNotificationsRead]);

  const liveNotifications = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [];

    for (const n of adminNotifications || []) {
      const iconName: React.ComponentProps<typeof Ionicons>['name'] =
        n.category === 'PEAK_ALERT'
          ? 'flame'
          : n.category === 'APP_UPDATE'
            ? 'sparkles'
            : n.category === 'PROMO'
              ? 'gift'
              : 'notifications';
      items.push({
        id: `admin-${n.id}`,
        kind: 'NOTIFICATION',
        category: (n.category || 'ANNOUNCEMENT').replace('_', ' '),
        timeLabel: formatShortDateTime(n.createdAt),
        title: n.title,
        body: n.body,
        icon: iconName,
        route: (n.deepLinkRoute || undefined) as Href | undefined,
        ctaLabel: n.deepLinkRoute ? 'Open' : undefined,
        unread: !readIds[`admin-${n.id}`],
      });
    }

    const unlockedCount = questsSummary?.unlockedPromosCount ?? 0;

    if (unlockedCount > 0) {
      items.push({
        id: 'notif-unlocked-rewards',
        kind: 'NOTIFICATION',
        category: 'REWARD READY',
        timeLabel: 'Action required',
        title: `${unlockedCount} unlocked promotion${unlockedCount === 1 ? '' : 's'} ready`,
        body: 'Tap to claim your bonus payout or activate your 0% commission pass.',
        icon: 'gift',
        route: '/opportunities',
        ctaLabel: 'Claim now',
        unread: !readIds['notif-unlocked-rewards'],
      });
    }

    const firstQuest = questsSummary?.activeQuests?.find((q) => q.status !== 'COMPLETED');
    if (firstQuest) {
      const done = Math.min(firstQuest.completedTrips, firstQuest.targetTrips);
      const remaining = Math.max(0, firstQuest.targetTrips - done);
      items.push({
        id: `notif-quest-${firstQuest.id}`,
        kind: 'NOTIFICATION',
        category: `${firstQuest.cadence} QUEST`,
        timeLabel: formatTimeRemaining(firstQuest.endsAt),
        title: `${firstQuest.title} (${done}/${firstQuest.targetTrips} trips)`,
        body:
          remaining > 0
            ? `Complete ${remaining} more trip${remaining === 1 ? '' : 's'} to unlock ${firstQuest.promoTitle}.`
            : `${firstQuest.promoTitle} is ready inside Opportunities.`,
        icon: 'trophy',
        route: '/opportunities',
        ctaLabel: 'View progress',
        unread: !readIds[`notif-quest-${firstQuest.id}`],
      });
    }

    const latestPayout = earningsSummary?.recentPayouts?.[0];
    if (latestPayout) {
      items.push({
        id: `notif-payout-${latestPayout.id}`,
        kind: 'NOTIFICATION',
        category: 'EARNINGS',
        timeLabel: formatShortDateTime(latestPayout.createdAt),
        title: `${formatLak(latestPayout.amountLak)} · ${latestPayout.title}`,
        body: latestPayout.subtitle || 'Credited to your driver earnings ledger.',
        icon: 'wallet',
        route: '/earnings',
        ctaLabel: 'View earnings',
        unread: false,
      });
    }

    if (referralSummary?.referralCode) {
      items.push({
        id: 'notif-referral-code',
        kind: 'NOTIFICATION',
        category: 'REFERRALS',
        timeLabel: `${referralSummary.invitedCount} invited`,
        title: `Share code ${referralSummary.referralCode} for ${formatLak(referralSummary.rewardPerInviteLak)}`,
        body: `Invite drivers to complete ${referralSummary.targetTripsPerInvite} trips and unlock bonus cash.`,
        icon: 'person-add',
        route: '/refer',
        ctaLabel: 'Invite driver',
        unread: false,
      });
    }

    return items;
  }, [adminNotifications, questsSummary, earningsSummary, referralSummary, readIds]);

  const markAllRead = () => {
    const next: Record<string, boolean> = {};
    for (const item of liveNotifications) {
      next[item.id] = true;
    }
    setReadIds(next);
  };

  const handleCardPress = (item: FeedItem) => {
    if (item.unread) {
      setReadIds((prev) => ({ ...prev, [item.id]: true }));
    }
    if (item.route) {
      router.push(item.route);
    }
  };

  const hasUnread = liveNotifications.some((n) => n.unread);

  const renderFeedCard = (item: FeedItem) => {
    const interactive = Boolean(item.route);
    const Container: any = interactive ? TouchableOpacity : View;

    return (
      <Container
        key={item.id}
        onPress={interactive ? () => handleCardPress(item) : undefined}
        activeOpacity={0.82}
        style={[
          styles.card,
          {
            backgroundColor: palette.card,
            borderColor: item.unread ? palette.borderStrong : palette.border,
          },
        ]}
      >
        <View style={styles.cardRow}>
          <View style={[styles.iconTile, { backgroundColor: palette.cardMuted }]}>
            <Ionicons name={item.icon} size={20} color={palette.icon} />
          </View>

          <View style={styles.cardContent}>
            <View style={styles.metaRow}>
              <View style={styles.categoryWrap}>
                {item.unread ? (
                  <View style={[styles.unreadDot, { backgroundColor: palette.icon }]} />
                ) : null}
                <Text style={[styles.categoryText, { color: palette.subtext }]}>
                  {item.category}
                </Text>
              </View>
              <Text style={[styles.timeText, { color: palette.subtext }]}>{item.timeLabel}</Text>
            </View>

            <Text style={[styles.cardTitle, { color: palette.text }]}>{item.title}</Text>
            <Text style={[styles.cardBody, { color: palette.subtext }]}>{item.body}</Text>

            {item.ctaLabel ? (
              <View style={styles.ctaRow}>
                <View style={[styles.ctaPill, { backgroundColor: palette.cardMuted }]}>
                  <Text style={[styles.ctaPillText, { color: palette.text }]}>
                    {item.ctaLabel}
                  </Text>
                  <Ionicons name="chevron-forward" size={14} color={palette.iconMuted} />
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Container>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="Notifications & Updates"
        subtitle="Alerts, app updates & partner notices"
        rightElement={
          <TouchableOpacity onPress={() => refreshAll(true)} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={18} color={palette.icon} />
          </TouchableOpacity>
        }
      />

      {/* Segmented Filter Chips */}
      <View style={[styles.filterBar, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
        {(
          [
            { key: 'ALL', label: 'All' },
            { key: 'NOTIFICATIONS', label: `Notifications (${liveNotifications.length})` },
            { key: 'NOTICES', label: 'Updates & Notices' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setFilter(tab.key)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? palette.primary : palette.cardMuted,
                  borderColor: active ? palette.primary : palette.border,
                },
              ]}
              activeOpacity={0.82}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: active ? palette.primaryText : palette.subtext },
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => refreshAll(true)}
            tintColor={palette.icon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {(filter === 'ALL' || filter === 'NOTIFICATIONS') ? (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionLabel, { color: palette.subtext }]}>
                LIVE NOTIFICATIONS
              </Text>
              {hasUnread ? (
                <TouchableOpacity onPress={markAllRead} activeOpacity={0.75}>
                  <Text style={[styles.markReadText, { color: palette.text }]}>Mark all read</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {liveNotifications.length > 0 ? (
              liveNotifications.map(renderFeedCard)
            ) : (
              <View style={[styles.emptyBox, { backgroundColor: palette.card, borderColor: palette.border }]}>
                <Ionicons name="checkmark-done-circle" size={32} color={palette.iconMuted} />
                <Text style={[styles.emptyTitle, { color: palette.text }]}>All caught up</Text>
                <Text style={[styles.emptyBody, { color: palette.subtext }]}>
                  Quest unlocks, payouts, and referral updates will appear here automatically.
                </Text>
              </View>
            )}
          </>
        ) : null}

        {(filter === 'ALL' || filter === 'NOTICES') ? (
          <>
            <Text style={[styles.sectionLabel, { color: palette.subtext, marginTop: filter === 'ALL' ? 8 : 0 }]}>
              UPDATES & PARTNER NOTICES
            </Text>
            {STATIC_UPDATES.map(renderFeedCard)}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  refreshBtn: { padding: 6 },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 42,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  markReadText: {
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  categoryWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  timeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  cardBody: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  ctaRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  ctaPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  emptyBody: {
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '500',
  },
});
