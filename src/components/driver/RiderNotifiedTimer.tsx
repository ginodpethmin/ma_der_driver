import React from 'react';
import { Text, View } from 'react-native';

interface RiderNotifiedTimerProps {
  waitingSeconds: number;
  formatTimer: (seconds: number) => string;
}

export const RiderNotifiedTimer: React.FC<RiderNotifiedTimerProps> = ({
  waitingSeconds,
  formatTimer,
}) => {
  return (
    <View className="items-center justify-center my-3 py-1">
      <Text className="text-gray-900 text-lg font-bold mb-1.5">
        {waitingSeconds > 0 ? 'Rider notified' : 'Rider late • Penalty fee applies'}
      </Text>
      <View
        className={`px-5 py-1.5 rounded-full border items-center justify-center ${
          waitingSeconds > 0 ? 'border-gray-900 bg-white' : 'border-red-600 bg-red-50'
        }`}
      >
        <Text
          className={`font-black text-lg ${
            waitingSeconds > 0 ? 'text-gray-900' : 'text-red-600'
          }`}
        >
          {formatTimer(waitingSeconds)}
        </Text>
      </View>
    </View>
  );
};
