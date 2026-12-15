import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Info, Car, Bike, ArrowRight } from 'lucide-react-native';
import { Ride } from '../../types';

interface TripScannerModalProps {
  visible: boolean;
  onClose: () => void;
  rides: Ride[];
  onAcceptRide: (rideId: string) => void;
}

export const TripScannerModal: React.FC<TripScannerModalProps> = ({
  visible,
  onClose,
  rides,
  onAcceptRide,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      animationType="slide"
      transparent={false}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Top Header Bar matching photo */}
        <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top + 8, 20) }]}>
          <TouchableOpacity onPress={onClose} style={styles.headerIconButton} activeOpacity={0.7}>
            <X size={22} color="#ffffff" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Trip scanner ({rides.length})</Text>

          <TouchableOpacity style={styles.headerIconButton} activeOpacity={0.7}>
            <Info size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Scrollable List of Trip Cards */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 24, 36) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {rides.map((ride) => {
            const baseFare = Number(ride.offerFareLak || ride.finalFareLak || 0);
            const formattedFare = baseFare.toLocaleString();

            return (
              <View key={ride.id} style={styles.tripCard}>
                {/* Large Fare Price Header */}
                <Text style={styles.fareText}>₭ {formattedFare} LAK</Text>

                {/* Vehicle Type Pill Badge */}
                <View style={styles.vehiclePill}>
                  {ride.vehicleType === 'MOTORCYCLE' ? (
                    <Bike size={14} color="#4b5563" />
                  ) : (
                    <Car size={14} color="#4b5563" />
                  )}
                  <Text style={styles.vehiclePillText}>
                    {ride.vehicleType || 'CAR'}
                  </Text>
                </View>

                {/* Route Section */}
                <View style={styles.routeContainer}>
                  {/* Pickup Step */}
                  <View style={styles.routeStep}>
                    <View style={styles.openCircleIcon}>
                      <View style={styles.openCircleInner} />
                    </View>
                    <View style={styles.routeTextWrapper}>
                      <Text style={styles.addressText} numberOfLines={1}>
                        {ride.pickupAddress}
                      </Text>
                      <Text style={styles.subtitleText}>
                        ({ride.pickupDistanceAwayKm || 1.2} km away, ~3 min)
                      </Text>
                    </View>
                  </View>

                  {/* Vertical Dotted Line */}
                  <View style={styles.dottedLineContainer}>
                    <View style={styles.dot} />
                    <View style={styles.dot} />
                    <View style={styles.dot} />
                  </View>

                  {/* Dropoff Step */}
                  <View style={styles.routeStep}>
                    <View style={styles.filledCircleIcon} />
                    <View style={styles.routeTextWrapper}>
                      <Text style={styles.addressText} numberOfLines={1}>
                        {ride.dropoffAddress}
                      </Text>
                      <Text style={styles.subtitleText}>
                        (~15 min, {ride.tripDistanceKm || 5.0} km)
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Full-width Warm Yellow Accept Button */}
                <TouchableOpacity
                  onPress={() => onAcceptRide(ride.id)}
                  style={styles.acceptTripButton}
                  activeOpacity={0.85}
                >
                  <Text style={styles.acceptTripButtonText}>Accept trip</Text>
                </TouchableOpacity>
              </View>
            );
          })}

          {/* Bottom Footer Notice matching reference photo */}
          <View style={styles.footerContainer}>
            <Text style={styles.footerMainText}>That's all for now.</Text>
            <Text style={styles.footerSubText}>
              More trips will appear here once riders nearby make requests.
            </Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: '#0f0f0f',
  },
  headerIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  tripCard: {
    backgroundColor: '#ffffff',
    borderRadius: 28,
    padding: 22,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  fareText: {
    fontSize: 28,
    fontWeight: '900',
    color: '#111827',
    marginBottom: 8,
  },
  vehiclePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginBottom: 20,
    gap: 6,
  },
  vehiclePillText: {
    color: '#374151',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  routeContainer: {
    marginBottom: 22,
  },
  routeStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  openCircleIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2.5,
    borderColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  openCircleInner: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  filledCircleIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#111827',
    marginTop: 2,
  },
  dottedLineContainer: {
    marginLeft: 8,
    height: 22,
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  dot: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1.25,
    backgroundColor: '#9ca3af',
  },
  routeTextWrapper: {
    flex: 1,
    marginLeft: 12,
  },
  addressText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2937',
    lineHeight: 20,
  },
  subtitleText: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
    fontWeight: '500',
  },
  acceptTripButton: {
    backgroundColor: '#fcd34d',
    paddingVertical: 16,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#f59e0b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  acceptTripButtonText: {
    color: '#1e1b4b',
    fontSize: 16,
    fontWeight: '800',
  },
  footerContainer: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  footerMainText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  footerSubText: {
    color: '#9ca3af',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
