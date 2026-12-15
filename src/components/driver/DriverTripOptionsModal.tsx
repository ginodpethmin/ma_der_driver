import {
  AlertTriangle,
  MoreVertical,
  PhoneCall,
  X,
} from 'lucide-react-native';
import { BanknoteIcon } from '@solar-icons/react-native/bold/banknote';
import { BoxIcon } from '@solar-icons/react-native/bold/box';
import React from 'react';
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ride } from '../../types';
import {
  getParcelCategoryLabel,
  getParcelDimensions,
  getParcelHandlingSummary,
  getParcelSizeTitle,
  getParcelVehicleBadge,
  getParcelWeightText,
} from '../../utils/parcelFormatters';

interface DriverTripOptionsModalProps {
  visible: boolean;
  activeTrip: Ride;
  bottomInset: number;
  onClose: () => void;
  onCancelTrip: (reason?: string) => void;
}

const CANCELLATION_REASONS = [
  'Accepted trip by accident',
  'Problem with pickup route',
  'Made a wrong turn',
  "Pickup isn't worth it",
  'Not safe to pick up',
  'Vehicle issue',
];

export const DriverTripOptionsModal: React.FC<DriverTripOptionsModalProps> = ({
  visible,
  activeTrip,
  bottomInset,
  onClose,
  onCancelTrip,
}) => {
  const insets = useSafeAreaInsets();
  const isParcel = activeTrip.serviceType === 'parcel';
  const parcel = activeTrip.parcelDetails || null;
  const parcelHandling = isParcel ? getParcelHandlingSummary(parcel) : null;
  const hasHandlingBonus = Boolean(parcelHandling && parcelHandling.totalHandlingFeeLak > 0);

  const handleSelectReason = (reason: string) => {
    Alert.alert(
      isParcel ? 'Cancel Delivery?' : 'Cancel Trip?',
      `Are you sure you want to cancel this ${isParcel ? 'delivery' : 'trip'}?\nReason: "${reason}"`,
      [
        { text: 'Keep Driving', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: () => {
            onClose();
            onCancelTrip(reason);
          },
        },
      ]
    );
  };

  const dialNumber = (phone?: string, label = 'contact') => {
    const cleanPhone = phone?.trim();
    if (!cleanPhone) {
      Alert.alert('No Phone Number', `No phone number provided for ${label}.`);
      return;
    }
    Linking.openURL(`tel:${cleanPhone}`).catch(() => {
      Alert.alert('Call Failed', `Cannot dial ${cleanPhone} on this device.`);
    });
  };

  const handleCallPassenger = () => {
    dialNumber(
      isParcel ? parcel?.senderPhone || activeTrip.riderPhone : activeTrip.riderPhone || '02055512345',
      isParcel ? 'sender' : 'passenger'
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View
        className="flex-1 bg-white px-6"
        style={{
          paddingTop: Math.max(insets.top + 8, 20),
          paddingBottom: Math.max(bottomInset + 16, 24),
        }}
      >
        {/* Top Close Button */}
        <TouchableOpacity
          onPress={onClose}
          className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mb-4"
          activeOpacity={0.8}
        >
          <X size={22} color="#1f2937" />
        </TouchableOpacity>

        {/* Scrollable Manifest + Cancellation Reasons */}
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {/* Passenger / Order Header */}
          <View className="flex-row items-center justify-between mb-5 pb-4 border-b border-gray-100">
            <View className="flex-1 pr-2">
              {isParcel && (
                <View className="self-start flex-row items-center bg-[#FFF7CF] border border-amber-400 px-3 py-1 rounded-full mb-2">
                  <BoxIcon size={16} color="#D97706" />
                  <Text className="text-[#92400E] font-sans-bold text-xs ml-1.5">
                    PARCEL DELIVERY • {getParcelVehicleBadge(activeTrip.vehicleType)}
                  </Text>
                </View>
              )}
              <Text className="text-gray-900 text-3xl font-gevora mb-1">
                {isParcel
                  ? parcel?.senderName || activeTrip.riderName || 'Parcel Sender'
                  : activeTrip.riderName || 'Passenger'}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <Text className="text-gray-600 font-sans-bold text-base">
                  {activeTrip.riderRating || 4.9} ★
                </Text>
                <Text className="text-gray-400 text-base">•</Text>
                <Text className="text-gray-600 font-sans-bold text-base">
                  {activeTrip.vehicleType || 'CAR'}
                </Text>
              </View>
            </View>

            {!isParcel && (
              <TouchableOpacity
                onPress={handleCallPassenger}
                activeOpacity={0.8}
                className="w-14 h-14 rounded-full bg-gray-100 items-center justify-center border border-gray-200 shadow-sm"
              >
                <PhoneCall size={26} color="#1f2937" />
              </TouchableOpacity>
            )}
          </View>

          {/* Full Parcel Manifest Details */}
          {isParcel && (
            <View className="mb-6">
              {/* Package Specs */}
              <View className="bg-[#FFF7CF] border border-amber-200 rounded-2xl p-4 mb-3">
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-xs font-sans-bold text-[#92400E] uppercase tracking-wider">
                    Package Details
                  </Text>
                  <View className="flex-row items-center gap-1.5">
                    {parcel?.isFragile && (
                      <View className="flex-row items-center bg-[#DC2626] px-2.5 py-0.5 rounded-full">
                        <AlertTriangle size={11} color="#FFFFFF" />
                        <Text className="text-[11px] font-sans-bold text-white ml-1 uppercase">
                          Fragile
                        </Text>
                      </View>
                    )}
                    {parcel?.keepUpright && (
                      <View className="flex-row items-center bg-white border border-amber-400 px-2.5 py-0.5 rounded-full">
                        <Text className="text-[11px] font-sans-bold text-[#92400E] uppercase">
                          Keep Upright ↑
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
                <Text className="text-base font-sans-bold text-gray-900">
                  {getParcelSizeTitle(parcel?.size)} • {getParcelWeightText(parcel)} •{' '}
                  {getParcelCategoryLabel(parcel?.itemCategory)}
                </Text>
                <Text className="text-xs font-sans-medium text-gray-600 mt-1">
                  Max size: {getParcelDimensions(parcel?.size)}
                </Text>
                <View className="flex-row items-center mt-2">
                  <BanknoteIcon size={15} color="#059669" />
                  <Text className="text-xs font-sans-bold text-[#065F46] ml-1.5">
                    {parcel?.payer === 'receiver'
                      ? 'Receiver pays cash at drop-off'
                      : 'Sender pays cash at pickup'}
                  </Text>
                </View>
                {hasHandlingBonus && parcelHandling && (
                  <View className="mt-2.5 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    <Text className="text-xs font-sans-bold text-[#B91C1C]">
                      Extra care pay included: +₭{' '}
                      {parcelHandling.totalHandlingFeeLak.toLocaleString()}
                    </Text>
                    <Text className="text-[11px] font-sans-medium text-[#7F1D1D] mt-0.5">
                      {parcelHandling.detailText}
                    </Text>
                  </View>
                )}
              </View>

              {/* Sender Card */}
              <View className="bg-gray-50 border border-gray-200 rounded-2xl p-4 mb-3">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-[11px] font-sans-bold text-emerald-700 uppercase tracking-wider">
                      Pickup • Sender
                    </Text>
                    <Text className="text-base font-sans-bold text-gray-900 mt-0.5">
                      {parcel?.senderName || activeTrip.riderName || 'Sender'}
                    </Text>
                    {!!(parcel?.senderPhone || activeTrip.riderPhone) && (
                      <Text className="text-sm font-sans-medium text-gray-600 mt-0.5">
                        {parcel?.senderPhone || activeTrip.riderPhone}
                      </Text>
                    )}
                    <Text className="text-xs font-sans-medium text-gray-500 mt-1">
                      {activeTrip.pickupAddress}
                    </Text>
                    {!!parcel?.pickupNote && (
                      <Text className="text-xs font-sans-bold text-[#92400E] mt-1.5">
                        Note: {parcel.pickupNote}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      dialNumber(parcel?.senderPhone || activeTrip.riderPhone, 'sender')
                    }
                    activeOpacity={0.8}
                    className="w-12 h-12 rounded-full bg-white items-center justify-center border border-gray-200 shadow-sm"
                  >
                    <PhoneCall size={20} color="#059669" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Recipient Card */}
              <View className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-[11px] font-sans-bold text-red-600 uppercase tracking-wider">
                      Dropoff • Recipient
                    </Text>
                    <Text className="text-base font-sans-bold text-gray-900 mt-0.5">
                      {parcel?.recipientName || 'Recipient'}
                    </Text>
                    {!!parcel?.recipientPhone && (
                      <Text className="text-sm font-sans-medium text-gray-600 mt-0.5">
                        {parcel.recipientPhone}
                      </Text>
                    )}
                    <Text className="text-xs font-sans-medium text-gray-500 mt-1">
                      {activeTrip.dropoffAddress}
                    </Text>
                    {!!parcel?.dropoffNote && (
                      <Text className="text-xs font-sans-bold text-[#92400E] mt-1.5">
                        Note: {parcel.dropoffNote}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity
                    onPress={() => dialNumber(parcel?.recipientPhone, 'recipient')}
                    activeOpacity={0.8}
                    className="w-12 h-12 rounded-full bg-white items-center justify-center border border-gray-200 shadow-sm"
                  >
                    <PhoneCall size={20} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}

          {/* Issue Section Title */}
          <Text className="text-gray-600 font-sans-bold text-base mb-4">
            Something wrong? Choose an issue:
          </Text>

          {/* Cancellation Reasons List */}
          {CANCELLATION_REASONS.map((reason, index) => (
            <TouchableOpacity
              key={index}
              onPress={() => handleSelectReason(reason)}
              className="flex-row items-center py-4 border-b border-gray-100"
              activeOpacity={0.7}
            >
              <X size={20} color="#1f2937" />
              <Text className="text-gray-900 font-sans-bold text-lg ml-4">
                {reason}
              </Text>
            </TouchableOpacity>
          ))}

          {/* More Issues Row */}
          <TouchableOpacity
            onPress={() => handleSelectReason('Other reason')}
            className="flex-row items-center py-4"
            activeOpacity={0.7}
          >
            <MoreVertical size={20} color="#1f2937" />
            <Text className="text-gray-900 font-sans-bold text-lg ml-4">
              More issues
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
};
