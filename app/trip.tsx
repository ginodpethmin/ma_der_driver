import { Stack } from 'expo-router';
import React from 'react';
import { DriverActiveTripScreen } from '../src/screens/DriverActiveTripScreen';

export default function TripRoute() {
  return (
    <>
      <Stack.Screen
        options={{
          gestureEnabled: false,
          fullScreenGestureEnabled: false,
        }}
      />
      <DriverActiveTripScreen />
    </>
  );
}
