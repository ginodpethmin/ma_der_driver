import React, { useEffect, useRef } from 'react';
import { Animated, DimensionValue, StyleProp, ViewStyle } from 'react-native';
import { useScreenPalette } from './ScreenHeader';

interface PulseSkeletonProps {
  width?: DimensionValue;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * 60 FPS native opacity pulse skeleton matching the AddAddressView loading placeholders.
 */
export const PulseSkeleton: React.FC<PulseSkeletonProps> = ({
  width = '100%',
  height,
  borderRadius = 12,
  style,
}) => {
  const palette = useScreenPalette();
  const pulseAnim = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.35,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: palette.isDark ? '#242426' : '#E2E8F0',
          opacity: pulseAnim,
        },
        style,
      ]}
    />
  );
};
