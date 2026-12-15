import { useDriverStore } from '../../store/useDriverStore';
import { CheckCircle2 } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ride } from '../../types';

interface WaitingForRiderModalProps {
  visible: boolean;
  ride: Ride | null;
  offeredFareLak: number;
  onCancelOffer: () => void;
  onRiderAccepted?: () => void;
}

export const WaitingForRiderModal: React.FC<WaitingForRiderModalProps> = ({
  visible,
  ride,
  offeredFareLak,
  onCancelOffer,
  onRiderAccepted,
}) => {
  const DURATION_SECONDS = 15;
  const [countdown, setCountdown] = useState<number>(DURATION_SECONDS);

  // Backward progress bar (starts at 1 = 100%, depletes to 0% over 15s)
  const progressAnim = useRef(new Animated.Value(1)).current;
  const hasDismissedRef = useRef<boolean>(false);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const onCancelRef = useRef(onCancelOffer);
  onCancelRef.current = onCancelOffer;

  const onAcceptedRef = useRef(onRiderAccepted);
  onAcceptedRef.current = onRiderAccepted;

  // 15s backward depleting progress bar in yellow
  useEffect(() => {
    if (!visible || !ride) {
      if (timerRef.current) clearInterval(timerRef.current);
      animRef.current?.stop();
      return;
    }

    hasDismissedRef.current = false;
    setCountdown(DURATION_SECONDS);
    progressAnim.setValue(1);

    // Linear backward animation: 1.0 (100%) -> 0.0 (0%) over exactly 15s
    const anim = Animated.timing(progressAnim, {
      toValue: 0,
      duration: DURATION_SECONDS * 1000,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animRef.current = anim;
    anim.start(({ finished }) => {
      if (finished && !hasDismissedRef.current) {
        hasDismissedRef.current = true;
        onCancelRef.current?.();
      }
    });

    // 1-second countdown ticker
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!hasDismissedRef.current) {
            hasDismissedRef.current = true;
            onCancelRef.current?.();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    timerRef.current = interval;

    return () => {
      clearInterval(interval);
      anim.stop();
    };
  }, [visible, ride?.id, progressAnim]);

  // Handle Rider Acceptance if triggered
  const activeTrip = useDriverStore((s) => s.activeTrip);
  const isAccepted =
    ride?.status === 'ACCEPTED' ||
    ride?.status === 'BID_ACCEPTED' ||
    ride?.status === 'OFFER_ACCEPTED' ||
    activeTrip?.status === 'ACCEPTED';

  useEffect(() => {
    if (visible && isAccepted && ride) {
      hasDismissedRef.current = true;
      if (timerRef.current) clearInterval(timerRef.current);
      animRef.current?.stop();

      const timeout = setTimeout(() => {
        onAcceptedRef.current?.();
      }, 1200);

      return () => clearTimeout(timeout);
    }
  }, [visible, isAccepted, ride]);

  // If not visible or no active ride, never render (prevent any mock/fallback leaks)
  if (!visible || !ride) {
    return null;
  }

  const activeRide: Ride = ride;
  const displayFare = offeredFareLak > 0 ? offeredFareLak : (activeRide.offerFareLak || activeRide.finalFareLak || 0);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const handleCancelPress = () => {
    if (hasDismissedRef.current) return;
    hasDismissedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    animRef.current?.stop();
    onCancelOffer();
  };

  return (
    <Modal
      animationType="fade"
      transparent={true}
      visible={visible}
      onRequestClose={handleCancelPress}
      statusBarTranslucent={true}
    >
      <View style={styles.overlay}>
        <View style={styles.cardContainer}>
          {isAccepted ? (
            /* Rider Accepted View */
            <View style={styles.acceptedContainer}>
              <View style={styles.successIconWrapper}>
                <CheckCircle2 size={52} color="#10b981" strokeWidth={2.4} />
              </View>
              <Text style={styles.headerLabel}>Rider Accepted</Text>
              <Text style={styles.bigAmountText}>
                ₭ {displayFare.toLocaleString()}
              </Text>
              <Text style={styles.subLabelText}>
                Trip with {activeRide.riderName} is ready to start
              </Text>

              <TouchableOpacity
                onPress={() => onAcceptedRef.current?.()}
                style={styles.actionButton}
                activeOpacity={0.85}
              >
                <Text style={styles.actionButtonText}>Start Trip</Text>
              </TouchableOpacity>
            </View>
          ) : (
            /* Waiting for Rider View (Exact UI layout matching reference image) */
            <>
              {/* Top Section: Header Label + Big Black Amount */}
              <View style={styles.topSection}>
                <Text style={styles.headerLabel}>Offered Fare</Text>
                {/* Huge Bold Black Number */}
                <Text style={styles.bigAmountText}>
                  ₭ {displayFare.toLocaleString()}
                </Text>
              </View>

              {/* Middle Section: Subtitle (matches "Monthly Spending Limit") */}
              <Text style={styles.subLabelText}>Awaiting rider confirmation</Text>

              {/* Backward Progress Bar in Yellow (depletes from 100% to 0% over 15s) */}
              <View style={styles.progressBarTrack}>
                <Animated.View
                  style={[
                    styles.progressBarFill,
                    { width: progressWidth },
                  ]}
                />
              </View>

              {/* Stats Row (matches "Spent $2,886" and "Budget Remaining $5,114") */}
              <View style={styles.statsRow}>
                <View style={styles.statColLeft}>
                  <Text style={styles.statLabel}>Rider</Text>
                  <Text style={styles.statValue} numberOfLines={1}>
                    {activeRide.riderName || 'Passenger'}
                  </Text>
                </View>

                <View style={styles.statColRight}>
                  <Text style={styles.statLabel}>Trip Distance</Text>
                  <Text style={styles.statValue}>
                    {activeRide.distanceKm ? `${activeRide.distanceKm} km` : '3.8 km'}
                  </Text>
                </View>
              </View>

              {/* Bottom Full-Width Dark Pill Button (matches "View More") */}
              <TouchableOpacity
                onPress={handleCancelPress}
                style={styles.actionButton}
                activeOpacity={0.85}
              >
                <Text style={styles.actionButtonText}>Cancel Offer</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: '#FFFFFF',
    borderRadius: 36,
    paddingTop: 28,
    paddingBottom: 26,
    paddingHorizontal: 26,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.1,
    shadowRadius: 30,
    elevation: 16,
  },
  topSection: {
    marginBottom: 16,
  },
  headerLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#9CA3AF',
    marginBottom: 6,
    letterSpacing: -0.1,
  },
  bigAmountText: {
    fontSize: 35,
    fontWeight: '900',
    color: '#000000',
    letterSpacing: -0.8,
  },
  subLabelText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#9CA3AF',
    marginBottom: 10,
    letterSpacing: -0.1,
  },
  progressBarTrack: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E5E7EB',
    overflow: 'hidden',
    marginBottom: 18,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#F5C542', // Vibrant yellow backward progress bar
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 26,
    paddingTop: 2,
  },
  statColLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  statColRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#9CA3AF',
    marginBottom: 4,
    letterSpacing: -0.1,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: -0.3,
  },
  actionButton: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    backgroundColor: '#262626',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  acceptedContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  successIconWrapper: {
    marginBottom: 12,
  },
});