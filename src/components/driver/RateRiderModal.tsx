import { Star } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ride } from '../../types';

interface RateRiderModalProps {
  visible: boolean;
  activeTrip: Ride | null;
  onRateAndFinish: (rating: number) => void;
}

export const RateRiderModal: React.FC<RateRiderModalProps> = ({
  visible,
  activeTrip,
  onRateAndFinish,
}) => {
  const insets = useSafeAreaInsets();
  const [rating, setRating] = useState<number>(5);

  if (!activeTrip) return null;

  const isParcel = activeTrip.serviceType === 'parcel';
  const riderName = isParcel
    ? activeTrip.parcelDetails?.senderName || activeTrip.riderName || 'Sender'
    : activeTrip.riderName || 'Passenger';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => onRateAndFinish(rating)}
    >
      <View
        className="flex-1 bg-white justify-between px-6"
        style={{
          paddingTop: Math.max(insets.top + 40, 60),
          paddingBottom: Math.max(insets.bottom + 16, 24),
        }}
      >
        {/* Top Header & Interactive Star Rating */}
        <View className="items-center mt-10">
          <Text className="text-gray-600 text-xl font-sans-medium mb-3">
            {isParcel ? 'How was your parcel sender?' : 'How was your rider?'}
          </Text>

          <Text className="text-gray-900 text-3xl font-gevora mb-8 text-center">
            {riderName}
          </Text>

          {/* 5-Star Selection Row */}
          <View className="flex-row items-center justify-center gap-3">
            {[1, 2, 3, 4, 5].map((starIndex) => {
              const isSelected = starIndex <= rating;
              return (
                <TouchableOpacity
                  key={starIndex}
                  onPress={() => setRating(starIndex)}
                  activeOpacity={0.7}
                  className="p-1"
                >
                  <Star
                    size={42}
                    color={isSelected ? '#FFD700' : '#e5e7eb'}
                    fill={isSelected ? '#FFD700' : 'transparent'}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Bottom Black Action Button */}
        <View className="w-full gap-3">
          <TouchableOpacity
            onPress={() => onRateAndFinish(rating)}
            activeOpacity={0.85}
            className="w-full bg-black py-4.5 rounded-2xl items-center justify-center shadow-md"
          >
            <Text className="text-white font-sans-extrabold text-xl">
              Rate Rider & Complete
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onRateAndFinish(5)}
            activeOpacity={0.7}
            className="w-full py-2 items-center justify-center"
          >
            <Text className="text-gray-500 font-sans-semibold text-base">
              Skip & Go to Home
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
