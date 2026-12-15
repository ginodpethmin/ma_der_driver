import { X } from 'lucide-react-native';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

interface ActiveTripTopHeaderProps {
  topInset: number;
  onCancelTrip: () => void;
}

export const ActiveTripTopHeader: React.FC<ActiveTripTopHeaderProps> = ({
  topInset,
  onCancelTrip,
}) => {
  return (
    <View
      className="absolute left-4 right-4 z-50 flex-row items-center justify-between"
      style={{ top: Math.max(topInset + 8, 16) }}
      pointerEvents="box-none"
    >
      <TouchableOpacity
        onPress={onCancelTrip}
        className="flex-row items-center bg-red-600 px-4 py-2.5 rounded-full gap-1.5 shadow-md"
        activeOpacity={0.8}
      >
        <X size={20} color="#ffffff" />
        <Text className="text-white font-bold text-lg">Cancel Trip</Text>
      </TouchableOpacity>
    </View>
  );
};
