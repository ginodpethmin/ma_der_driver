import {
  Clock,
  Flame,
  Info,
  MapPin,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { calculateDistanceMeters, useDriverStore } from '../../store/useDriverStore';

interface TrendsPeakTimesModalProps {
  visible: boolean;
  onClose: () => void;
}

interface HourlyDemand {
  time: string;
  demand: number; // 1-10
  isCurrent?: boolean;
  surge?: string;
}

export const TrendsPeakTimesModal: React.FC<TrendsPeakTimesModalProps> = ({
  visible,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [selectedTab, setSelectedTab] = useState<'today' | 'weekly'>('today');
  const peakZones = useDriverStore((s) => s.peakZones);
  const fetchPeakZones = useDriverStore((s) => s.fetchPeakZones);
  const currentLocation = useDriverStore((s) => s.currentLocation);

  useEffect(() => {
    if (visible) {
      fetchPeakZones().catch(() => {});
    }
  }, [visible, fetchPeakZones]);

  const hourlyData: HourlyDemand[] = [
    { time: '6 AM', demand: 3 },
    { time: '7 AM', demand: 7, surge: '1.2x' },
    { time: '8 AM', demand: 10, surge: '1.5x' },
    { time: '9 AM', demand: 8, surge: '1.3x' },
    { time: '11 AM', demand: 5 },
    { time: '1 PM', demand: 6, surge: '1.2x' },
    { time: '4 PM', demand: 7 },
    { time: '5 PM', demand: 9, isCurrent: true, surge: '1.4x' },
    { time: '6 PM', demand: 10, surge: '1.6x' },
    { time: '8 PM', demand: 7, surge: '1.2x' },
    { time: '10 PM', demand: 5 },
  ];

  const peakWindows = [
    {
      id: 'morning',
      title: 'Morning Rush Hour',
      time: '07:00 AM – 09:30 AM',
      multiplier: 'Up to 1.5x',
      traffic: 'Heavy Traffic',
      trafficColor: '#EF4444',
      description: 'High commuter volume heading towards commercial districts.',
    },
    {
      id: 'evening',
      title: 'Evening Commute Peak',
      time: '05:00 PM – 08:30 PM',
      multiplier: 'Up to 1.6x',
      traffic: 'Very Heavy',
      trafficColor: '#DC2626',
      description: 'Highest earnings window. Continuous trip requests across city center.',
    },
    {
      id: 'night',
      title: 'Night Leisure & Dining',
      time: '09:30 PM – 12:00 AM',
      multiplier: 'Up to 1.3x',
      traffic: 'Smooth Flow',
      trafficColor: '#10B981',
      description: 'Popular restaurants, entertainment zones, and airport runs.',
    },
  ];

  const busyHotspots = useMemo(() => {
    const active = (peakZones || []).filter((z) => z.isActive);
    if (active.length === 0) {
      return [
        { name: 'Morning Market (Talat Sao) & Patuxai', eta: '4 min', demand: 'Very High' },
        { name: 'Chanthabouly & Lane Xang Ave', eta: '6 min', demand: 'High' },
        { name: 'Wattay International Airport', eta: '10 min', demand: 'High' },
        { name: 'That Luang & Saysettha', eta: '12 min', demand: 'Moderate' },
      ];
    }
    const baseLat = currentLocation?.latitude || 17.9708;
    const baseLng = currentLocation?.longitude || 102.6186;
    return active.map((z) => {
      const distKm = calculateDistanceMeters(baseLat, baseLng, z.latitude, z.longitude) / 1000;
      const etaMin = Math.max(2, Math.round(distKm * 2.2));
      return {
        name: `${z.name} (${z.surgeMultiplier.toFixed(1)}x)`,
        eta: `${etaMin} min`,
        demand: z.demandLevel.replace('_', ' '),
      };
    });
  }, [peakZones, currentLocation]);

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View
              style={[
                styles.sheetContainer,
                { paddingBottom: Math.max(insets.bottom + 16, 24) },
              ]}
            >
              {/* Header */}
              <View style={styles.headerRow}>
                <View style={styles.headerTitleCol}>
                  <View style={styles.headerBadgeRow}>
                    <Flame size={20} color="#F59E0B" fill="#F59E0B" />
                    <Text style={styles.headerBadgeText}>LIVE TRENDS</Text>
                  </View>
                  <Text style={styles.headerTitle}>Traffic & Peak Hours</Text>
                </View>
              
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.closeButton}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <X size={20} color="#374151" strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
              >
                {/* Current Surge Highlight Card */}
                <View style={styles.highlightCard}>
                  <View style={styles.highlightHeader}>
                    <View style={styles.pulseDotWrapper}>
                      <View style={styles.pulseDot} />
                      <Text style={styles.highlightStatus}>Peak Demand Right Now</Text>
                    </View>
                    <View style={styles.surgeTag}>
                      <Zap size={13} color="#FFFFFF" strokeWidth={2.5} />
                      <Text style={styles.surgeTagText}>+20% to +60%</Text>
                    </View>
                  </View>
                  <Text style={styles.highlightSubtitle}>
                    Trips started in active zones are currently paying higher base fares.
                  </Text>
                </View>

                {/* Hourly Demand Histogram */}
                <View style={styles.sectionCard}>
                  <View style={styles.sectionHeaderRow}>
                    <Text style={styles.sectionTitle}>Hourly Ride Demand</Text>
                    <Text style={styles.sectionSubtitle}>Average relative volume</Text>
                  </View>

                  <View style={styles.histogramRow}>
                    {hourlyData.map((item, idx) => {
                      const barHeight = Math.max(16, (item.demand / 10) * 85);
                      const isHigh = item.demand >= 8;
                      const isMed = item.demand >= 6 && item.demand < 8;

                      return (
                        <View key={idx} style={styles.barCol}>
                          {item.surge && (
                            <Text style={styles.barSurgeText}>{item.surge}</Text>
                          )}
                          <View
                            style={[
                              styles.barFill,
                              {
                                height: barHeight,
                                backgroundColor: item.isCurrent
                                  ? '#2563EB'
                                  : isHigh
                                  ? '#3B82F6'
                                  : isMed
                                  ? '#93C5FD'
                                  : '#E2E8F0',
                              },
                            ]}
                          />
                          <Text
                            style={[
                              styles.barTimeText,
                              item.isCurrent && styles.barTimeCurrent,
                            ]}
                            numberOfLines={1}
                          >
                            {item.time}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>

                {/* Peak Earning Windows */}
                <View style={styles.sectionContainer}>
                  <Text style={styles.sectionTitle}>Best Times to Drive</Text>

                  {peakWindows.map((window) => (
                    <View key={window.id} style={styles.peakWindowCard}>
                      <View style={styles.peakWindowHeader}>
                        <View style={styles.windowTimeRow}>
                          <Clock size={16} color="#2563EB" strokeWidth={2.2} />
                          <Text style={styles.windowTimeText}>{window.time}</Text>
                        </View>
                        <View
                          style={[
                            styles.trafficPill,
                            { backgroundColor: `${window.trafficColor}15` },
                          ]}
                        >
                          <Text
                            style={[
                              styles.trafficPillText,
                              { color: window.trafficColor },
                            ]}
                          >
                            {window.traffic}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.windowBody}>
                        <Text style={styles.windowTitle}>{window.title}</Text>
                        <Text style={styles.windowDesc}>{window.description}</Text>
                      </View>

                      <View style={styles.windowFooter}>
                        <Flame size={14} color="#F59E0B" strokeWidth={2.2} />
                        <Text style={styles.windowMultiplier}>
                          Expected surge: {window.multiplier}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>

                {/* Hotspot Areas */}
                <View style={styles.sectionContainer}>
                  <Text style={styles.sectionTitle}>Highest Demand Zones</Text>

                  <View style={styles.hotspotsGrid}>
                    {busyHotspots.map((spot, idx) => (
                      <View key={idx} style={styles.hotspotCard}>
                        <View style={styles.hotspotTop}>
                          <MapPin size={15} color="#2563EB" strokeWidth={2.4} />
                          <Text style={styles.hotspotName} numberOfLines={1}>
                            {spot.name}
                          </Text>
                        </View>
                        <View style={styles.hotspotBottom}>
                          <Text style={styles.hotspotDemand}>{spot.demand}</Text>
                          <Text style={styles.hotspotEta}>~{spot.eta} away</Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Pro Tip */}
                <View style={styles.proTipCard}>
                  <Info size={18} color="#2563EB" strokeWidth={2.2} />
                  <Text style={styles.proTipText}>
                    Tip: Position your vehicle near major transit intersections 15 minutes
                    before peak windows to get priority matching.
                  </Text>
                </View>
              </ScrollView>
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
    backgroundColor: 'rgba(0, 0, 0, 0.50)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerTitleCol: {
    flex: 1,
  },
  headerBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  headerBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
    letterSpacing: 0.8,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: -0.3,
  },
  closeButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  highlightCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
  },
  highlightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  pulseDotWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  highlightStatus: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  surgeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  surgeTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  highlightSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18,
  },
  sectionCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  histogramRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 120,
    paddingTop: 14,
  },
  barCol: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    flex: 1,
    height: '100%',
  },
  barSurgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#2563EB',
    marginBottom: 4,
  },
  barFill: {
    width: 12,
    borderRadius: 6,
    marginBottom: 6,
  },
  barTimeText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#64748B',
  },
  barTimeCurrent: {
    color: '#2563EB',
    fontWeight: '800',
  },
  sectionContainer: {
    marginBottom: 20,
  },
  peakWindowCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  peakWindowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  windowTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  windowTimeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  trafficPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  trafficPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  windowBody: {
    marginBottom: 8,
  },
  windowTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 2,
  },
  windowDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  windowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  windowMultiplier: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D97706',
  },
  hotspotsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  hotspotCard: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  hotspotTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  hotspotName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  hotspotBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hotspotDemand: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  hotspotEta: {
    fontSize: 10,
    color: '#64748B',
  },
  proTipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  proTipText: {
    flex: 1,
    fontSize: 12,
    color: '#1E40AF',
    lineHeight: 18,
  },
});
