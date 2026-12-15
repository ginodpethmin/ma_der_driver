import { Navigation, Navigation2, Siren } from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTimeBasedTheme } from '../../hooks/useTimeBasedTheme';

interface ActiveTripFloatingControlsProps {
  sheetHeight: number;
  onOpenGoogleMaps: () => void;
  onRecenterMap: () => void;
  onSosEmergency: () => void;
}

export const ActiveTripFloatingControls: React.FC<ActiveTripFloatingControlsProps> = ({
  sheetHeight,
  onOpenGoogleMaps,
  onRecenterMap,
  onSosEmergency,
}) => {
  const theme = useTimeBasedTheme();

  // Smooth synchronized spring animation for floating controls positioning
  const animatedBottom = useRef(new Animated.Value(sheetHeight + 16)).current;

  useEffect(() => {
    Animated.spring(animatedBottom, {
      toValue: sheetHeight + 16,
      damping: 24,
      mass: 0.85,
      stiffness: 190,
      useNativeDriver: false,
    }).start();
  }, [sheetHeight]);

  return (
    <Animated.View
      style={[
        styles.floatingContainer,
        { bottom: animatedBottom },
      ]}
      pointerEvents="box-none"
    >
      {/* Left: Black Navigate Button */}
      <TouchableOpacity
        style={styles.navigateBtn}
        onPress={onOpenGoogleMaps}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Navigate with external map"
      >
        <Navigation2 size={18} color="#ffffff" strokeWidth={2.4} />
        <Text style={styles.navigateText}>Navigate</Text>
      </TouchableOpacity>

      {/* Right Column: SOS and Recenter Buttons */}
      <View style={styles.rightColumn} pointerEvents="box-none">
        {/* Floating Safety Toolkit / SOS Siren Button in Red */}
        <TouchableOpacity
          style={[
            styles.floatingCircularBtn,
            {
              backgroundColor: theme.floatingBtnBg,
              borderColor: theme.floatingBtnBorder,
              shadowOpacity: theme.floatingBtnShadowOpacity,
            },
          ]}
          onPress={onSosEmergency}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="SOS Emergency"
        >
          <Siren size={24} color="#EF4444" strokeWidth={2.4} />
        </TouchableOpacity>

        {/* Floating Recenter Map Button */}
        <TouchableOpacity
          style={[
            styles.floatingCircularBtn,
            {
              backgroundColor: theme.floatingBtnBg,
              borderColor: theme.floatingBtnBorder,
              shadowOpacity: theme.floatingBtnShadowOpacity,
            },
          ]}
          onPress={onRecenterMap}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Recenter Map"
        >
          <Navigation size={22} color="#3B82F6" fill="#3B82F6" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    zIndex: 40,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  rightColumn: {
    alignItems: 'center',
    gap: 12,
  },
  floatingCircularBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 8,
  },
  navigateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000000',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.20)',
  },
  navigateText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 16,
    letterSpacing: 0.3,
  },
});
