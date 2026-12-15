import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenHeader, useScreenPalette } from '../components/driver/ScreenHeader';
import { PulseSkeleton } from '../components/driver/PulseSkeleton';
import { useDriverStore } from '../store/useDriverStore';
import { RideHistoryItem } from '../types';
import {
  formatDistance,
  formatLak,
  formatShortDateTime,
  formatVehicleTypeLabel,
} from '../utils/formatters';

type HistoryFilter = 'ALL' | 'COMPLETED' | 'CANCELLED';

const FILTER_OPTIONS: { key: HistoryFilter; label: string }[] = [
  { key: 'ALL', label: 'All Trips' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

/**
 * Displays the driver's historical rides from PostgreSQL with status filters and detail inspection.
 */
export const ActivityHistoryScreen: React.FC = () => {
  const palette = useScreenPalette();
  const rideHistory = useDriverStore((s) => s.rideHistory);
  const fetchRideHistory = useDriverStore((s) => s.fetchRideHistory);
  const distanceUnit = useDriverStore((s) => s.appSettings.distanceUnit);

  const [filter, setFilter] = useState<HistoryFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<RideHistoryItem | null>(null);

  const loadHistory = useCallback(
    async (statusFilter: HistoryFilter, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        await fetchRideHistory(statusFilter);
      } catch (err: any) {
        setErrorMsg(err?.response?.data?.error || 'Could not load trip history.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchRideHistory]
  );

  useEffect(() => {
    loadHistory(filter);
  }, [filter, loadHistory]);

  const summary = useMemo(() => {
    const completedTrips = rideHistory.filter((r) => r.status === 'COMPLETED');
    const totalLak = completedTrips.reduce(
      (sum, r) => sum + Number(r.finalFareLak || r.estimatedFareLak || 0),
      0
    );
    const totalDistKm = completedTrips.reduce((sum, r) => sum + Number(r.distanceKm || 0), 0);
    return {
      count: rideHistory.length,
      completedCount: completedTrips.length,
      totalLak,
      totalDistKm,
    };
  }, [rideHistory]);

  const renderStatusBadge = (status: string) => {
    const upper = status.toUpperCase();
    const isCompleted = upper === 'COMPLETED';
    const isCancelled = upper === 'CANCELLED';

    return (
      <View style={[styles.statusBadge, { backgroundColor: palette.cardMuted }]}>
        <Ionicons
          name={isCompleted ? 'checkmark-circle' : isCancelled ? 'close-circle' : 'time'}
          size={13}
          color={palette.icon}
        />
        <Text style={[styles.statusBadgeText, { color: palette.text }]}>{upper.replace('_', ' ')}</Text>
      </View>
    );
  };

  const renderTripItem = ({ item }: { item: RideHistoryItem }) => {
    const fare = Number(item.finalFareLak || item.estimatedFareLak || 0);
    return (
      <TouchableOpacity
        onPress={() => setSelectedTrip(item)}
        style={[
          styles.tripCard,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
        activeOpacity={0.82}
      >
        <View style={styles.cardTopRow}>
          <View style={styles.dateRow}>
            <Ionicons name="calendar" size={13} color={palette.iconMuted} />
            <Text style={[styles.dateText, { color: palette.subtext }]}>
              {formatShortDateTime(item.createdAt)}
            </Text>
          </View>
          {renderStatusBadge(item.status)}
        </View>

        <View style={styles.routeBlock}>
          <View style={styles.routeRow}>
            <View style={[styles.dot, { backgroundColor: palette.icon }]} />
            <Text style={[styles.addressText, { color: palette.text }]} numberOfLines={1}>
              {item.pickupAddress || 'Pickup location'}
            </Text>
          </View>
          <View style={[styles.routeConnector, { backgroundColor: palette.border }]} />
          <View style={styles.routeRow}>
            <View style={[styles.dot, { backgroundColor: palette.subtext }]} />
            <Text style={[styles.addressText, { color: palette.text }]} numberOfLines={1}>
              {item.dropoffAddress || 'Dropoff destination'}
            </Text>
          </View>
        </View>

        <View style={[styles.cardFooter, { borderTopColor: palette.border }]}>
          <View style={styles.metaGroup}>
            <Text style={[styles.metaText, { color: palette.subtext }]}>
              {item.riderName || 'Passenger'} · {formatDistance(item.distanceKm, distanceUnit)} ·{' '}
              {item.durationMinutes || 0} min
            </Text>
          </View>
          <Text style={[styles.fareText, { color: palette.text }]}>{formatLak(fare)}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="Activity History"
        subtitle={`${summary.count} trips · ${formatLak(summary.totalLak)}`}
        rightElement={
          <TouchableOpacity
            onPress={() => loadHistory(filter, true)}
            style={styles.refreshBtn}
            activeOpacity={0.75}
          >
            <Ionicons name="refresh" size={18} color={palette.icon} />
          </TouchableOpacity>
        }
      />

      {/* Filter Tabs */}
      <View style={[styles.filterBar, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              onPress={() => setFilter(opt.key)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? palette.primary : palette.cardMuted,
                  borderColor: active ? palette.primary : palette.border,
                },
              ]}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: active ? palette.primaryText : palette.subtext },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Summary Strip */}
      <View style={[styles.summaryBanner, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: palette.subtext }]}>Completed</Text>
          <Text style={[styles.summaryVal, { color: palette.text }]}>{summary.completedCount}</Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: palette.subtext }]}>Trip Distance</Text>
          <Text style={[styles.summaryVal, { color: palette.text }]}>
            {formatDistance(summary.totalDistKm, distanceUnit)}
          </Text>
        </View>
        <View style={[styles.summaryDivider, { backgroundColor: palette.border }]} />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryLabel, { color: palette.subtext }]}>Fare Total</Text>
          <Text style={[styles.summaryVal, { color: palette.text }]}>
            {formatLak(summary.totalLak)}
          </Text>
        </View>
      </View>

      {loading && rideHistory.length === 0 ? (
        <View style={styles.listContent}>
          <PulseSkeleton height={106} borderRadius={16} />
          <PulseSkeleton height={106} borderRadius={16} />
          <PulseSkeleton height={106} borderRadius={16} />
          <PulseSkeleton height={106} borderRadius={16} />
        </View>
      ) : errorMsg ? (
        <View style={styles.centerBox}>
          <Text style={[styles.centerText, { color: palette.danger }]}>{errorMsg}</Text>
          <TouchableOpacity
            onPress={() => loadHistory(filter)}
            style={[styles.retryBtn, { backgroundColor: palette.primary }]}
          >
            <Text style={[styles.retryBtnText, { color: palette.primaryText }]}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={rideHistory}
          keyExtractor={(item) => item.id}
          renderItem={renderTripItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadHistory(filter, true)}
              tintColor={palette.icon}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Ionicons name="car" size={44} color={palette.iconMuted} />
              <Text style={[styles.emptyTitle, { color: palette.text }]}>No trips found</Text>
              <Text style={[styles.centerText, { color: palette.subtext }]}>
                Completed and cancelled trips will appear here automatically.
              </Text>
            </View>
          }
        />
      )}

      {/* Trip Detail Inspection Modal */}
      <Modal
        visible={!!selectedTrip}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedTrip(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.grabHandleRow}>
              <View style={[styles.grabHandle, { backgroundColor: palette.borderStrong }]} />
            </View>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: palette.text }]}>Trip Details</Text>
              <TouchableOpacity
                onPress={() => setSelectedTrip(null)}
                style={[styles.closeBtn, { backgroundColor: palette.cardMuted }]}
              >
                <Ionicons name="close" size={18} color={palette.icon} />
              </TouchableOpacity>
            </View>

            {selectedTrip ? (
              <View style={styles.modalBody}>
                <View style={styles.modalRowBetween}>
                  {renderStatusBadge(selectedTrip.status)}
                  <Text style={[styles.modalFare, { color: palette.text }]}>
                    {formatLak(selectedTrip.finalFareLak || selectedTrip.estimatedFareLak)}
                  </Text>
                </View>

                <View style={[styles.detailBox, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}>
                  <View style={styles.detailLine}>
                    <Ionicons name="location" size={16} color={palette.icon} />
                    <Text style={[styles.detailText, { color: palette.text }]}>
                      {selectedTrip.pickupAddress}
                    </Text>
                  </View>
                  <View style={styles.detailLine}>
                    <Ionicons name="navigate" size={15} color={palette.iconMuted} />
                    <Text style={[styles.detailText, { color: palette.text }]}>
                      {selectedTrip.dropoffAddress}
                    </Text>
                  </View>
                </View>

                <View style={styles.specRow}>
                  <View style={styles.specItem}>
                    <Ionicons name="person" size={14} color={palette.iconMuted} />
                    <Text style={[styles.specText, { color: palette.text }]}>
                      {selectedTrip.riderName || 'Passenger'}
                    </Text>
                  </View>
                  <View style={styles.specItem}>
                    <Ionicons name="star" size={14} color={palette.icon} />
                    <Text style={[styles.specText, { color: palette.text }]}>
                      {Number(selectedTrip.riderRating || 5.0).toFixed(1)}
                    </Text>
                  </View>
                </View>

                <View style={styles.specRow}>
                  <Text style={[styles.specLabel, { color: palette.subtext }]}>Vehicle:</Text>
                  <Text style={[styles.specText, { color: palette.text }]}>
                    {formatVehicleTypeLabel(selectedTrip.vehicleType)}{' '}
                    {selectedTrip.vehicleModel ? `· ${selectedTrip.vehicleModel}` : ''}
                  </Text>
                </View>

                <View style={styles.specRow}>
                  <Text style={[styles.specLabel, { color: palette.subtext }]}>Distance / Duration:</Text>
                  <Text style={[styles.specText, { color: palette.text }]}>
                    {formatDistance(selectedTrip.distanceKm, distanceUnit)} ·{' '}
                    {selectedTrip.durationMinutes || 0} min
                  </Text>
                </View>

                <View style={styles.specRow}>
                  <Text style={[styles.specLabel, { color: palette.subtext }]}>Trip ID:</Text>
                  <Text style={[styles.specLabel, { color: palette.subtext }]} numberOfLines={1}>
                    {selectedTrip.id}
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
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
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  summaryBanner: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  summaryCol: { flex: 1, alignItems: 'center' },
  summaryLabel: { fontSize: 11, fontWeight: '600', marginBottom: 3 },
  summaryVal: { fontSize: 15, fontWeight: '800' },
  summaryDivider: { width: 1, marginVertical: 4 },
  listContent: { padding: 16, gap: 12, paddingBottom: 36 },
  tripCard: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dateText: { fontSize: 12, fontWeight: '600' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  routeBlock: { marginBottom: 12 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 9, height: 9, borderRadius: 4.5 },
  routeConnector: { width: 2, height: 12, marginLeft: 3.5, marginVertical: 2 },
  addressText: { flex: 1, fontSize: 14, fontWeight: '700' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  metaGroup: { flex: 1, paddingRight: 8 },
  metaText: { fontSize: 12, fontWeight: '600' },
  fareText: { fontSize: 16, fontWeight: '900' },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', marginTop: 6 },
  centerText: { fontSize: 14, textAlign: 'center', fontWeight: '500' },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
    borderTopWidth: 1,
  },
  grabHandleRow: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  grabHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 22, fontWeight: '800' },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { gap: 12 },
  modalRowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalFare: { fontSize: 22, fontWeight: '900' },
  detailBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  detailLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  detailText: { flex: 1, fontSize: 14, fontWeight: '600' },
  specRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  specItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  specLabel: { fontSize: 13, fontWeight: '600' },
  specText: { fontSize: 14, fontWeight: '700' },
});
