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
import { formatDistance, formatLak, formatVehicleTypeLabel } from '../utils/formatters';

/**
 * Displays live driver rating, acceptance/cancellation/completion rates, distance, and active vehicle metrics.
 */
export const PerformanceScreen: React.FC = () => {
  const router = useRouter();
  const palette = useScreenPalette();
  const performanceStats = useDriverStore((s) => s.performanceStats);
  const driverProfile = useDriverStore((s) => s.driverProfile);
  const distanceUnit = useDriverStore((s) => s.appSettings.distanceUnit);
  const fetchDriverPerformance = useDriverStore((s) => s.fetchDriverPerformance);

  const [loading, setLoading] = useState(!performanceStats);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!performanceStats) setLoading(true);
      try {
        await fetchDriverPerformance();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchDriverPerformance, performanceStats]
  );

  useEffect(() => {
    loadStats(false);
  }, [loadStats]);

  const rating = performanceStats?.rating ?? driverProfile.rating ?? 5.0;
  const completionRate = performanceStats?.completionRate ?? 100;
  const scorePoints = performanceStats?.scorePoints ?? 0;

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="My Performance"
        subtitle="Ratings, completion metrics & vehicle"
        rightElement={
          <TouchableOpacity onPress={() => loadStats(true)} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={20} color={palette.icon} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadStats(true)}
            tintColor={palette.icon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading && !performanceStats ? (
          <View style={{ gap: 14 }}>
            <PulseSkeleton height={130} borderRadius={20} />
            <PulseSkeleton height={105} borderRadius={16} />
            <PulseSkeleton height={105} borderRadius={16} />
          </View>
        ) : (
          <>
            {/* Rating & Score Hero */}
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
              <View style={styles.heroMetric}>
                <Ionicons name="star" size={24} color="#FFFFFF" />
                <Text style={styles.heroBigVal}>{Number(rating).toFixed(2)}</Text>
                <Text style={[styles.heroSub, { color: palette.heroSubtext }]}>Rider Rating</Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroMetric}>
                <Ionicons name="trophy" size={24} color="#FFFFFF" />
                <Text style={styles.heroBigVal}>{scorePoints}</Text>
                <Text style={[styles.heroSub, { color: palette.heroSubtext }]}>Driver Score</Text>
              </View>
            </View>

            {/* KPI Cards Grid */}
            <View style={styles.gridRow}>
              <View style={[styles.metricCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
                <Ionicons name="checkmark-circle" size={18} color={palette.icon} />
                <Text style={[styles.metricVal, { color: palette.text }]}>
                  {Math.round(performanceStats?.acceptanceRate ?? 100)}%
                </Text>
                <Text style={[styles.metricLbl, { color: palette.subtext }]}>Acceptance Rate</Text>
              </View>

              <View style={[styles.metricCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
                <Ionicons name="close-circle" size={18} color={palette.icon} />
                <Text style={[styles.metricVal, { color: palette.text }]}>
                  {Math.round(performanceStats?.cancellationRate ?? 0)}%
                </Text>
                <Text style={[styles.metricLbl, { color: palette.subtext }]}>Cancellation Rate</Text>
              </View>
            </View>

            <View style={styles.gridRow}>
              <View style={[styles.metricCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
                <Ionicons name="checkmark-done-circle" size={18} color={palette.icon} />
                <Text style={[styles.metricVal, { color: palette.text }]}>
                  {completionRate.toFixed(0)}%
                </Text>
                <Text style={[styles.metricLbl, { color: palette.subtext }]}>Completion Rate</Text>
              </View>

              <View style={[styles.metricCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
                <Ionicons name="navigate" size={18} color={palette.icon} />
                <Text style={[styles.metricVal, { color: palette.text }]}>
                  {formatDistance(performanceStats?.totalDistanceKm ?? 0, distanceUnit)}
                </Text>
                <Text style={[styles.metricLbl, { color: palette.subtext }]}>Total Driven</Text>
              </View>
            </View>

            <View style={styles.gridRow}>
              <View style={[styles.metricCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
                <Ionicons name="car" size={18} color={palette.icon} />
                <Text style={[styles.metricVal, { color: palette.text }]}>
                  {performanceStats?.completedTrips ?? 0}
                </Text>
                <Text style={[styles.metricLbl, { color: palette.subtext }]}>Completed Trips</Text>
              </View>

              <View style={[styles.metricCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
                <Ionicons name="ban" size={18} color={palette.icon} />
                <Text style={[styles.metricVal, { color: palette.text }]}>
                  {performanceStats?.cancelledTrips ?? 0}
                </Text>
                <Text style={[styles.metricLbl, { color: palette.subtext }]}>Cancelled Trips</Text>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
              <View style={styles.rowBetween}>
                <View style={styles.iconRow}>
                  <Ionicons name="cash" size={18} color={palette.icon} />
                  <Text style={[styles.cardTitle, { color: palette.text }]}>Average Fare per Trip</Text>
                </View>
                <Text style={[styles.fareHighlight, { color: palette.text }]}>
                  {formatLak(performanceStats?.averageFareLak ?? 0)}
                </Text>
              </View>
            </View>

            {/* Vehicle Card */}
            <View style={[styles.card, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
              <View style={styles.rowBetween}>
                <View style={styles.iconRow}>
                  <Ionicons name="car" size={18} color={palette.icon} />
                  <Text style={[styles.cardTitle, { color: palette.text }]}>Registered Vehicle</Text>
                </View>
                <TouchableOpacity onPress={() => router.push('/profile')}>
                  <Text style={[styles.editLink, { color: palette.text }]}>Edit</Text>
                </TouchableOpacity>
              </View>
              <Text style={[styles.vehicleModel, { color: palette.text }]}>
                {performanceStats?.vehicle?.model || driverProfile.vehicleModel || 'Not configured'}
              </Text>
              <Text style={[styles.vehicleMeta, { color: palette.subtext }]}>
                {formatVehicleTypeLabel(
                  performanceStats?.vehicle?.vehicleType || driverProfile.vehicleType
                )}{' '}
                · Plate: {performanceStats?.vehicle?.plateNumber || driverProfile.vehiclePlate || '—'} ·{' '}
                Seats: {performanceStats?.vehicle?.capacity || driverProfile.vehicleCapacity || 4}
              </Text>
            </View>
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
  heroCard: {
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroMetric: { flex: 1, alignItems: 'center', gap: 5 },
  heroBigVal: { fontSize: 28, fontWeight: '800', color: '#FFFFFF' },
  heroSub: { fontSize: 12, fontWeight: '500' },
  heroDivider: { width: 1, height: 56, backgroundColor: 'rgba(255,255,255,0.14)' },
  gridRow: { flexDirection: 'row', gap: 10 },
  metricCard: { flex: 1, borderRadius: 16, padding: 14, borderWidth: 1, gap: 5 },
  metricVal: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  metricLbl: { fontSize: 12, fontWeight: '500' },
  card: { borderRadius: 16, padding: 16, borderWidth: 1, gap: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  fareHighlight: { fontSize: 16, fontWeight: '800' },
  editLink: { fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
  vehicleModel: { fontSize: 16, fontWeight: '700', marginTop: 4 },
  vehicleMeta: { fontSize: 13, fontWeight: '400' },
});
