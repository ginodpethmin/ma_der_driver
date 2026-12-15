import { AlertTriangle, LeafIcon, MessageCircle, Phone } from 'lucide-react-native';
import { BanknoteIcon } from '@solar-icons/react-native/bold/banknote';
import { BoxIcon } from '@solar-icons/react-native/bold/box';
import React from 'react';
import {
  Alert,
  Linking,
  Platform,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { useDriverStore } from '../../store/useDriverStore';
import { Ride, TripStage } from '../../types';
import {
  getParcelCategoryLabel,
  getParcelHandlingSummary,
  getParcelSizeTitle,
  getParcelWeightText,
} from '../../utils/parcelFormatters';
import { RiderNotifiedTimer } from './RiderNotifiedTimer';
import { SlideToAction } from './SlideToAction';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface ActiveTripBottomSheetProps {
  activeTrip: Ride;
  tripStage: TripStage;
  waitingSeconds: number;
  bottomInset: number;
  formatTimer: (secs: number) => string;
  getStepSliderLabel: () => string;
  onStepAction: () => void;
  onContactPassenger: () => void;
  onOpenTripOptionsModal: () => void;
  onSosEmergency?: () => void;
  onLayoutChange: (height: number) => void;
  isCollapsed?: boolean;
  onToggleCollapse?: (collapsed: boolean) => void;
  distanceToTargetKm?: number;
}

export const ActiveTripBottomSheet: React.FC<ActiveTripBottomSheetProps> = ({
  activeTrip,
  tripStage,
  waitingSeconds,
  bottomInset,
  formatTimer,
  getStepSliderLabel,
  onStepAction,
  onContactPassenger,
  onOpenTripOptionsModal,
  onLayoutChange,
  distanceToTargetKm,
}) => {
  const unreadMessagesCount = useDriverStore((s) => s.unreadMessagesCount);

  // Stage-specific distance & ETA metrics (all in Km)
  const pickupDistKm = activeTrip.pickupDistanceAwayKm || 1.2;
  const dropoffDistKm = activeTrip.tripDistanceKm || activeTrip.distanceKm || 6.8;

  const isTransit = tripStage === 'IN_TRANSIT';
  const fallbackDistKm = isTransit ? dropoffDistKm : pickupDistKm;
  const rawDistKm = distanceToTargetKm ?? fallbackDistKm;
  const displayDistKm = Number(rawDistKm.toFixed(1));
  const displayTimeMin = Math.max(1, Math.round(displayDistKm * 2.5));

  // Dynamic formatted estimated arrival time (e.g. "2:57 PM")
  const formatArrivalTime = (minsFromNow: number) => {
    const d = new Date(Date.now() + minsFromNow * 60 * 1000);
    let h = d.getHours();
    const m = d.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    h = h ? h : 12;
    const mStr = m < 10 ? `0${m}` : `${m}`;
    return `${h}:${mStr} ${ampm}`;
  };

  const isParcel = activeTrip.serviceType === 'parcel';
  const parcel = activeTrip.parcelDetails || null;
  const parcelHandling = isParcel ? getParcelHandlingSummary(parcel) : null;
  const hasHandlingBonus = Boolean(parcelHandling && parcelHandling.totalHandlingFeeLak > 0);

  // Extract display contact name & phone (stage-aware for parcels: Sender at pickup, Recipient during delivery)
  const rawName = activeTrip.riderName?.trim() || 'Passenger';
  const riderFirstName = rawName.split(/\s+/)[0] || rawName;
  const senderDisplayName = parcel?.senderName?.trim() || riderFirstName;
  const recipientDisplayName = parcel?.recipientName?.trim() || 'Recipient';
  const activeContactName = isParcel
    ? isTransit
      ? `To ${recipientDisplayName}`
      : `From ${senderDisplayName}`
    : riderFirstName;

  const activeParcelNote = isTransit ? parcel?.dropoffNote?.trim() : parcel?.pickupNote?.trim();
  const parcelSizeTitle = getParcelSizeTitle(parcel?.size);
  const parcelWeightText = getParcelWeightText(parcel);
  const parcelCategoryLabel = getParcelCategoryLabel(parcel?.itemCategory);

  const handleCallPassenger = () => {
    const phone = isParcel
      ? isTransit
        ? parcel?.recipientPhone || activeTrip.riderPhone || ''
        : parcel?.senderPhone || activeTrip.riderPhone || ''
      : activeTrip.riderPhone || '02055512345';

    if (!phone) {
      Alert.alert(
        'No Phone Number',
        `No phone number available for this ${isTransit ? 'recipient' : 'sender'}.`
      );
      return;
    }

    Linking.openURL(`tel:${phone}`).catch(() => {
      Alert.alert('Call Failed', `Cannot dial ${phone} on this device.`);
    });
  };

  return (
    <View
      onLayout={(e) => {
        const height = e.nativeEvent.layout.height;
        if (height > 0) {
          onLayoutChange(height);
        }
      }}
      className="absolute left-0 right-0 bottom-0 z-50 bg-white rounded-t-3xl shadow-2xl overflow-hidden"
      style={{
        paddingBottom: Math.max(bottomInset + 12, 18),
      }}
    >
      {/* 1. Drag Handle Bar (Tapping opens Trip Details / Options) */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onOpenTripOptionsModal}
        className="pt-2.5 pb-1 items-center justify-center w-full"
        accessibilityRole="button"
        accessibilityLabel="Trip Details & Options"
      >
        <View className="w-10 h-1 rounded-full bg-gray-300 self-center" />
      </TouchableOpacity>

      {/* 2. Top Header: ETA (Green) + Distance (Left) | Cancel Trip (Right) */}
      <View className="flex-row items-center justify-between px-5 pt-1 pb-2">
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onOpenTripOptionsModal}
          className="justify-center flex-1 pr-3"
          accessibilityRole="button"
          accessibilityLabel="View Trip Details"
        >
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[26px] font-sans-bold text-[#15803D] tracking-tight">
              {displayTimeMin} min
            </Text>
            <LeafIcon size={20} color="#15803D" strokeWidth={3} />
          </View>
          <Text className="text-[17px] font-sans-semibold text-gray-600 tracking-tight mt-0.5">
            {displayDistKm} km · {formatArrivalTime(displayTimeMin)}
          </Text>
        </TouchableOpacity>

        {/* Right: Red Cancel Trip / Delivery Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onOpenTripOptionsModal}
          className="bg-[#DC2626] rounded-full px-4 py-2.5 items-center justify-center shadow-sm"
          accessibilityRole="button"
          accessibilityLabel={isParcel ? 'Cancel Delivery' : 'Cancel Trip'}
        >
          <Text className="text-white text-[15px] font-sans-bold">
            {isParcel ? 'Cancel Delivery' : 'Cancel Trip'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Divider */}
      <View className="h-px bg-gray-100 mx-5 my-1" />

      {/* 3. Rider Info & Quick Action Buttons */}
      <View className="px-5 py-2">
        <View className="flex-row items-center justify-between w-full">
          {/* Call Passenger Button */}
          <TouchableOpacity
            onPress={handleCallPassenger}
            activeOpacity={0.8}
            className="w-12 h-12 rounded-full bg-gray-100 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel="Call Passenger"
          >
            <Phone size={22} color="#000000" strokeWidth={2.2} />
          </TouchableOpacity>

          {/* Center: Stage Subtitle & Bold Rider First Name (Tapping opens Trip Details & Options) */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onOpenTripOptionsModal}
            className="flex-1 items-center justify-center px-3"
            accessibilityRole="button"
            accessibilityLabel="Trip Details & Options"
          >
            {(tripStage === 'HEADING_TO_PICKUP' || tripStage === 'ARRIVED') && (
              <Text className="text-xs font-sans-semibold text-gray-500 uppercase tracking-widest mb-0.5">
                {isParcel
                  ? tripStage === 'ARRIVED'
                    ? 'Collect Parcel'
                    : 'Picking Up Parcel'
                  : 'Picking Up'}
              </Text>
            )}
            {tripStage === 'IN_TRANSIT' && (
              <Text className="text-xs font-sans-semibold text-blue-600 uppercase tracking-widest mb-0.5">
                {isParcel ? 'Delivering Parcel' : 'On Trip'}
              </Text>
            )}
            <Text
              className="text-[24px] font-gevora text-black text-center tracking-tight leading-7"
              numberOfLines={1}
            >
              {activeContactName}
            </Text>
          </TouchableOpacity>

          {/* Message / Chat Passenger Button */}
          <TouchableOpacity
            onPress={onContactPassenger}
            activeOpacity={0.8}
            className="w-12 h-12 rounded-full bg-gray-100 items-center justify-center relative"
            accessibilityRole="button"
            accessibilityLabel="Message Passenger"
          >
            <MessageCircle size={22} color="#000000" strokeWidth={2.2} />
            {unreadMessagesCount > 0 && (
              <View className="absolute top-0 right-0 min-w-[20px] h-5 rounded-full bg-red-500 items-center justify-center px-1 border-2 border-white">
                <Text className="text-[10px] font-extrabold text-white">
                  {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* 3b. Compact Parcel Manifest Strip (Parcel deliveries only) */}
      {isParcel && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={onOpenTripOptionsModal}
          className="mx-5 mb-2.5 px-3.5 py-2.5 rounded-2xl bg-[#FFF7CF] border border-amber-200"
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1 mr-2">
              <BoxIcon size={18} color="#D97706" />
              <Text
                className="text-[13px] font-sans-bold text-[#0F172A] ml-2 flex-1"
                numberOfLines={1}
              >
                {parcelSizeTitle} ({parcelWeightText}) • {parcelCategoryLabel}
              </Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              {parcel?.isFragile && (
                <View className="flex-row items-center bg-[#DC2626] px-2 py-0.5 rounded-full">
                  <AlertTriangle size={10} color="#FFFFFF" />
                  <Text className="text-[10px] font-sans-bold text-white ml-1 uppercase">
                    Fragile
                  </Text>
                </View>
              )}
              {parcel?.keepUpright && (
                <View className="flex-row items-center bg-[#FEF3C7] border border-amber-400 px-2 py-0.5 rounded-full">
                  <Text className="text-[10px] font-sans-bold text-[#92400E] uppercase">
                    Keep Upright ↑
                  </Text>
                </View>
              )}
            </View>
          </View>
          <View className="flex-row items-center mt-1.5">
            <BanknoteIcon size={14} color="#059669" />
            <Text className="text-[12px] font-sans-bold text-[#065F46] ml-1.5">
              {parcel?.payer === 'receiver'
                ? 'Collect cash from recipient at drop-off'
                : 'Collect cash from sender at pickup'}
            </Text>
          </View>
          {hasHandlingBonus && parcelHandling && (
            <View className="flex-row items-center mt-1.5 bg-red-50 border border-red-200 rounded-xl px-2.5 py-1.5">
              <AlertTriangle size={13} color="#DC2626" />
              <Text className="text-[11.5px] font-sans-bold text-[#B91C1C] ml-1.5 flex-1">
                Extra +₭ {parcelHandling.totalHandlingFeeLak.toLocaleString()} care pay included —{' '}
                {parcelHandling.labelText}
              </Text>
            </View>
          )}
          {!!activeParcelNote && (
            <Text className="text-[12px] font-sans-medium text-[#78350F] mt-1" numberOfLines={2}>
              {isTransit ? 'Dropoff note' : 'Pickup note'}: {activeParcelNote}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {/* 4. Rider Notified Timer (ARRIVED stage only) */}
      {tripStage === 'ARRIVED' && (
        <View className="px-5 mb-2">
          <RiderNotifiedTimer
            waitingSeconds={waitingSeconds}
            formatTimer={formatTimer}
          />
        </View>
      )}

      {/* 5. Primary Trip Action Slider - ALWAYS VISIBLE */}
      <View className="px-6 pt-1">
        <SlideToAction
          label={getStepSliderLabel()}
          onSwipeSuccess={onStepAction}
          trackColor="#ECEEF0"
          textColor="#000000"
          foregroundColor="transparent"
        />
      </View>
    </View>
  );
};
