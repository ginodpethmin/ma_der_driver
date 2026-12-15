import { CheckCircle2 } from 'lucide-react-native';
import React from 'react';
import { Modal, Text, TouchableOpacity, View } from 'react-native';
import { Ride } from '../../types';
import { getParcelHandlingSummary } from '../../utils/parcelFormatters';

interface TripCompletedModalProps {
  visible: boolean;
  activeTrip: Ride;
  totalFareFormatted: string;
  bottomInset: number;
  onFinishAndReturn: () => void;
}

export const TripCompletedModal: React.FC<TripCompletedModalProps> = ({
  visible,
  activeTrip,
  totalFareFormatted,
  bottomInset,
  onFinishAndReturn,
}) => {
  const isParcel = activeTrip.serviceType === 'parcel';
  const parcel = activeTrip.parcelDetails;
  const parcelHandling = isParcel ? getParcelHandlingSummary(parcel) : null;
  const hasHandlingBonus = Boolean(parcelHandling && parcelHandling.totalHandlingFeeLak > 0);
  const payerText =
    parcel?.payer === 'receiver'
      ? 'Cash (Collected from Receiver)'
      : 'Cash (Paid by Sender)';

  return (
    <Modal visible={visible} transparent={true} animationType="slide">
      <View className="flex-1 bg-black/60 items-center justify-end">
        <View
          className="w-full bg-white rounded-t-3xl p-6 border-t border-gray-100 shadow-2xl items-center"
          style={{ paddingBottom: Math.max(bottomInset + 20, 28) }}
        >
          <View className="w-16 h-16 rounded-full bg-emerald-100 items-center justify-center mb-4">
            <CheckCircle2 size={40} color="#059669" />
          </View>

          <Text className="text-gray-900 text-2xl font-gevora text-center mb-1">
            {isParcel ? 'Parcel Delivered!' : 'Trip Completed!'}
          </Text>
          <Text className="text-gray-500 font-sans-medium text-base text-center mb-5">
            {isParcel
              ? `Delivered to ${parcel?.recipientName || 'recipient'}.`
              : 'You have arrived at the dropoff destination.'}
          </Text>

          {/* Fare Summary Box */}
          <View className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-6">
            <View className="flex-row items-center justify-between border-b border-slate-200 pb-3 mb-3">
              <Text className="text-gray-600 font-sans-bold text-base">Total Earnings</Text>
              <Text className="text-emerald-600 font-sans-extrabold text-3xl">
                {totalFareFormatted} LAK
              </Text>
            </View>

            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-gray-500 font-sans-semibold text-sm">
                {isParcel ? 'Sender' : 'Passenger'}
              </Text>
              <Text className="text-gray-900 font-sans-bold text-sm">
                {isParcel
                  ? parcel?.senderName || activeTrip.riderName || 'Sender'
                  : activeTrip.riderName || 'Passenger'}
              </Text>
            </View>

            {isParcel && !!parcel?.recipientName && (
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-gray-500 font-sans-semibold text-sm">Recipient</Text>
                <Text className="text-gray-900 font-sans-bold text-sm">
                  {parcel.recipientName}
                </Text>
              </View>
            )}

            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-gray-500 font-sans-semibold text-sm">Distance</Text>
              <Text className="text-gray-900 font-sans-bold text-sm">
                {activeTrip.distanceKm || 6.5} km
              </Text>
            </View>

            {isParcel && hasHandlingBonus && parcelHandling && (
              <View className="flex-row items-center justify-between mb-2">
                <Text className="text-red-600 font-sans-semibold text-sm">
                  Care Bonus ({parcelHandling.labelText})
                </Text>
                <Text className="text-red-600 font-sans-bold text-sm">
                  +₭ {parcelHandling.totalHandlingFeeLak.toLocaleString()}
                </Text>
              </View>
            )}

            <View className="flex-row items-center justify-between">
              <Text className="text-gray-500 font-sans-semibold text-sm">Payment</Text>
              <Text className="text-emerald-700 font-sans-bold text-sm">
                {isParcel ? payerText : 'Cash'}
              </Text>
            </View>
          </View>

          {/* Complete & Return Home Button */}
          <TouchableOpacity
            onPress={onFinishAndReturn}
            className="w-full bg-[#FFD700] py-4 rounded-2xl items-center justify-center shadow-md border border-yellow-400"
            activeOpacity={0.85}
          >
            <Text className="text-[#1E2723] font-sans-extrabold text-xl">
              Finish & Return Home ✓
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
