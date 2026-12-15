import { AlertTriangle, Navigation, Star, User, X } from 'lucide-react-native';
import { BanknoteIcon } from '@solar-icons/react-native/bold/banknote';
import { BoxIcon } from '@solar-icons/react-native/bold/box';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../../constants/theme';
import { playRideRequestSound, stopRideRequestSound } from '../../services/soundService';
import { Ride } from '../../types';
import {
  getParcelCategoryLabel,
  getParcelHandlingSummary,
  getParcelSizeTitle,
  getParcelVehicleBadge,
  getParcelWeightText,
} from '../../utils/parcelFormatters';

interface HomeScreenRideOverlayProps {
  ride: Ride;
  onAccept: (rideId: string) => void;
  onDismiss: (rideId: string) => void;
  timeoutSeconds?: number;
}

export const HomeScreenRideOverlay: React.FC<HomeScreenRideOverlayProps> = ({
  ride,
  onAccept,
  onDismiss,
  timeoutSeconds = 20,
}) => {
  const baseFare = Number(ride.offerFareLak || ride.finalFareLak || 0);
  const formattedFare = baseFare.toLocaleString();

  const DURATION_SECONDS = timeoutSeconds > 0 ? timeoutSeconds : 20;
  const [secondsLeft, setSecondsLeft] = useState<number>(DURATION_SECONDS);

  const progressAnim = useRef(new Animated.Value(1)).current;
  const hasActedRef = useRef<boolean>(false);
  const animRef = useRef<Animated.CompositeAnimation | null>(null);

  // Store callbacks and latest props in refs to decouple them from timer effects
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const onAcceptRef = useRef(onAccept);
  onAcceptRef.current = onAccept;
  const rideIdRef = useRef(ride.id);
  rideIdRef.current = ride.id;

  // Stable Deny / Auto-Dismiss handler with empty deps
  const handleDeny = useCallback(() => {
    if (hasActedRef.current) return;
    hasActedRef.current = true;
    animRef.current?.stop();
    stopRideRequestSound();
    onDismissRef.current?.(rideIdRef.current);
  }, []);

  // Stable Accept handler with empty deps
  const handleAccept = useCallback(() => {
    if (hasActedRef.current) return;
    hasActedRef.current = true;
    animRef.current?.stop();
    stopRideRequestSound();
    onAcceptRef.current?.(rideIdRef.current);
  }, []);

  // Play audio alert on arrival or when a new fare is offered
  useEffect(() => {
    playRideRequestSound().catch(() => { });
    return () => {
      stopRideRequestSound();
    };
  }, [ride.id, ride.offerFareLak]);

  // Robust 20-second countdown and backward depleting progress bar
  // Only resets when a new ride arrives or when the offer fare changes
  useEffect(() => {
    hasActedRef.current = false;
    setSecondsLeft(DURATION_SECONDS);
    progressAnim.setValue(1);

    const startTime = Date.now();
    const durationMs = DURATION_SECONDS * 1000;

    // High-resolution interval based on wall-clock time so UI never lags or drifts
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remainingSec = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
      setSecondsLeft(remainingSec);
      if (remainingSec <= 0) {
        clearInterval(interval);
        handleDeny();
      }
    }, 200);

    // Continuous smooth backward depleting progress (100% -> 0%)
    const animation = Animated.timing(progressAnim, {
      toValue: 0,
      duration: durationMs,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animRef.current = animation;

    animation.start(({ finished }) => {
      if (finished && !hasActedRef.current) {
        handleDeny();
      }
    });

    return () => {
      clearInterval(interval);
      animation.stop();
    };
  }, [ride.id, ride.offerFareLak, DURATION_SECONDS]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const distanceAway = ride.pickupDistanceAwayKm
    ? `${ride.pickupDistanceAwayKm.toFixed(1)} km`
    : 'Nearby';
  const tripDist = ride.distanceKm
    ? `${ride.distanceKm.toFixed(1)} km trip`
    : 'Direct route';

  const isParcel = ride.serviceType === 'parcel';
  const parcel = ride.parcelDetails || null;
  const parcelSizeTitle = getParcelSizeTitle(parcel?.size);
  const parcelWeightText = getParcelWeightText(parcel);
  const parcelCategoryLabel = getParcelCategoryLabel(parcel?.itemCategory);
  const parcelVehicleBadge = getParcelVehicleBadge(ride.vehicleType);
  const parcelHandling = isParcel ? getParcelHandlingSummary(parcel) : null;
  const hasHandlingBonus = Boolean(parcelHandling && parcelHandling.totalHandlingFeeLak > 0);

  return (
    <View style={styles.overlayCard}>
      {/* Service Header & Dismiss Button */}
      <View style={styles.headerRow}>
        <View
          style={[
            styles.servicePill,
            isParcel && styles.parcelServicePill,
          ]}
        >
          {isParcel ? (
            <BoxIcon size={17} color="#D97706" />
          ) : (
            <User size={14} color="#1f2937" />
          )}
          <Text
            style={[
              styles.servicePillText,
              isParcel && styles.parcelServicePillText,
            ]}
          >
            {isParcel
              ? `PARCEL DELIVERY • ${parcelVehicleBadge}`
              : ride.vehicleType || 'CAR'}
          </Text>
        </View>

        <TouchableOpacity
          onPress={handleDeny}
          style={styles.dismissButton}
          activeOpacity={0.7}
          hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
        >
          <X size={18} color="#374151" />
        </TouchableOpacity>
      </View>

      {/* Fare Amount */}
      <Text style={styles.fareAmountText}>₭ {formattedFare} LAK</Text>

      {/* Extra Care Pay Callout (Fragile / Keep Upright Bonus) */}
      {isParcel && hasHandlingBonus && parcelHandling && (
        <View style={styles.handlingBonusBanner}>
          <View style={styles.handlingBonusIconWrap}>
            <AlertTriangle size={14} color="#DC2626" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.handlingBonusTitle}>
              Includes +₭ {parcelHandling.totalHandlingFeeLak.toLocaleString()} extra care pay
            </Text>
            <Text style={styles.handlingBonusSubtitle}>
              Paid extra for: {parcelHandling.detailText}
            </Text>
          </View>
        </View>
      )}

      {/* Rating */}
      <View style={styles.ratingRow}>
        <Star size={13} color="#f59e0b" fill="#f59e0b" />
        <Text style={styles.ratingText}>
          {ride.riderRating ? Number(ride.riderRating).toFixed(1) : '5.0'}
        </Text>
      </View>

      <View style={styles.divider} />

      {/* Parcel Specs Strip (Size, Weight, Category, Fragile Alert) */}
      {isParcel && (
        <View style={styles.parcelSpecRow}>
          <View style={styles.parcelSpecChip}>
            <Text style={styles.parcelSpecChipText}>
              {parcelSizeTitle} • {parcelWeightText}
            </Text>
          </View>
          <View style={styles.parcelSpecChip}>
            <Text style={styles.parcelSpecChipText}>{parcelCategoryLabel}</Text>
          </View>
          <View style={[styles.parcelSpecChip, styles.payerChip]}>
            <BanknoteIcon size={13} color="#059669" />
            <Text style={styles.payerChipText}>
              {parcel?.payer === 'receiver' ? 'Receiver pays' : 'Sender pays'}
            </Text>
          </View>
          {parcel?.isFragile && (
            <View style={styles.fragileChip}>
              <AlertTriangle size={11} color="#FFFFFF" />
              <Text style={styles.fragileChipText}>
                FRAGILE +₭ {(parcelHandling?.fragileFeeLak || 5000).toLocaleString()}
              </Text>
            </View>
          )}
          {parcel?.keepUpright && (
            <View style={styles.uprightChip}>
              <Text style={styles.uprightChipText}>
                KEEP UPRIGHT ↑ +₭ {(parcelHandling?.keepUprightFeeLak || 5000).toLocaleString()}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Route Timeline */}
      <View style={styles.routeSection}>
        {/* Pickup Step */}
        <View style={styles.stepRow}>
          <View style={styles.pickupDot} />
          <View style={styles.stepTextContainer}>
            <Text style={styles.stepSubtitle} numberOfLines={1}>
              {isParcel
                ? `${distanceAway} away — Pickup${parcel?.senderName ? ` (${parcel.senderName})` : ''}`
                : distanceAway}
            </Text>
            <Text style={styles.stepAddress} numberOfLines={1}>
              {ride.pickupAddress || 'Pickup Location'}
            </Text>
            {isParcel && !!parcel?.pickupNote && (
              <Text style={styles.parcelNoteText} numberOfLines={1}>
                Note: {parcel.pickupNote}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.connectingLine} />

        {/* Dropoff Step */}
        <View style={styles.stepRow}>
          <View style={styles.dropoffSquare} />
          <View style={styles.stepTextContainer}>
            <Text style={styles.stepSubtitle} numberOfLines={1}>
              {isParcel
                ? `${tripDist} — Dropoff${parcel?.recipientName ? ` (To: ${parcel.recipientName})` : ''}`
                : tripDist}
            </Text>
            <Text style={styles.stepAddress} numberOfLines={1}>
              {ride.dropoffAddress || 'Destination'}
            </Text>
            {isParcel && !!parcel?.dropoffNote && (
              <Text style={styles.parcelNoteText} numberOfLines={1}>
                Note: {parcel.dropoffNote}
              </Text>
            )}
          </View>
        </View>
      </View>

      {/* Route Badge */}
      <View style={styles.tagBadge}>
        <Navigation size={12} color="#4b5563" />
        <Text style={styles.tagBadgeText}>
          {isParcel ? 'Parcel delivery • Instant match' : 'Fastest route • Instant match'}
        </Text>
      </View>

      {/* Direct Accept Action */}
      <View style={styles.bottomBiddingSection}>
        {/* Accept Button with Backward Progress State */}
        <TouchableOpacity
          onPress={handleAccept}
          style={styles.acceptPrimaryButton}
          activeOpacity={0.85}
        >
          {/* Backward depleting progress fill */}
          <Animated.View
            style={[
              styles.acceptProgressFill,
              {
                width: progressWidth,
              },
            ]}
          />

          {/* Button content */}
          <View style={styles.acceptButtonContent}>
            <Text style={styles.acceptPrimaryButtonText}>
              {isParcel ? 'Accept Delivery' : 'Accept Trip'} • ₭ {formattedFare} ({secondsLeft}s)
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayCard: {
    backgroundColor: '#ffffff',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 12,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  servicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  servicePillText: {
    color: '#111827',
    fontWeight: '700',
    fontSize: 13,
  },
  parcelServicePill: {
    backgroundColor: '#FFF7CF',
    borderColor: '#F59E0B',
  },
  parcelServicePillText: {
    color: '#92400E',
    fontWeight: '800',
  },
  parcelSpecRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  parcelSpecChip: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  parcelSpecChipText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '700',
  },
  payerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  payerChipText: {
    color: '#065F46',
    fontSize: 12,
    fontWeight: '700',
  },
  fragileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DC2626',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  fragileChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  uprightChip: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  uprightChipText: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  parcelNoteText: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  dismissButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  fareAmountText: {
    fontSize: 32,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  handlingBonusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
    marginBottom: 8,
    gap: 8,
  },
  handlingBonusIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  handlingBonusTitle: {
    color: '#B91C1C',
    fontSize: 12.5,
    fontWeight: '800',
  },
  handlingBonusSubtitle: {
    color: '#7F1D1D',
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 12,
  },
  ratingText: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: '#f3f4f6',
    marginBottom: 14,
  },
  routeSection: {
    marginBottom: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pickupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginTop: 5,
    marginLeft: 3,
  },
  dropoffSquare: {
    width: 8,
    height: 8,
    backgroundColor: '#ef4444',
    marginTop: 5,
    marginLeft: 3,
  },
  connectingLine: {
    width: 1.5,
    height: 22,
    backgroundColor: '#d1d5db',
    marginLeft: 6,
    marginVertical: 2,
  },
  stepTextContainer: {
    flex: 1,
    marginLeft: 12,
  },
  stepSubtitle: {
    color: '#6b7280',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  stepAddress: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },
  tagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    alignSelf: 'flex-start',
    marginBottom: 14,
    gap: 6,
  },
  tagBadgeText: {
    color: '#4b5563',
    fontSize: 12,
    fontWeight: '600',
  },
  bottomBiddingSection: {
    marginTop: 2,
  },
  acceptPrimaryButton: {
    backgroundColor: '#fef08a', // Depleted time track
    height: 54,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary || '#FFD700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  acceptProgressFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: COLORS.primary || '#FFD700', // Active remaining time bar
  },
  acceptButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    paddingHorizontal: 12,
  },
  acceptPrimaryButtonText: {
    color: COLORS.primaryForeground || '#1E2723',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});