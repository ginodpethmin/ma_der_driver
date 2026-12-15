import { ArrowRight, Check } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Vibration,
  View,
} from 'react-native';

const TRACK_HEIGHT = 68;
const THUMB_SIZE = 56;
const THUMB_MARGIN = 6;
const TRACK_RADIUS = TRACK_HEIGHT / 2; // 34 - fully pill-curved capsule edges
const THUMB_RADIUS = THUMB_SIZE / 2; // 28 - perfectly matching circular knob

interface SlideToActionProps {
  label: string;
  onSwipeSuccess: () => void;
  trackColor?: string;
  textColor?: string;
  foregroundColor?: string;
}

export const SlideToAction: React.FC<SlideToActionProps> = ({
  label,
  onSwipeSuccess,
  trackColor = '#ECEEF0',
  textColor = '#000000',
  foregroundColor = 'rgba(0, 0, 0, 0.04)',
}) => {
  const [containerWidth, setContainerWidth] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  const containerWidthRef = useRef<number>(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const isCompletedRef = useRef<boolean>(false);
  const resetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep latest onSwipeSuccess callback in a ref to eliminate stale closure bugs
  const onSwipeSuccessRef = useRef(onSwipeSuccess);
  onSwipeSuccessRef.current = onSwipeSuccess;

  // Reset slider position & state when label changes
  useEffect(() => {
    if (resetTimeoutRef.current) {
      clearTimeout(resetTimeoutRef.current);
      resetTimeoutRef.current = null;
    }
    setIsCompleted(false);
    isCompletedRef.current = false;
    translateX.setValue(0);
  }, [label, translateX]);

  const onLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0 && width !== containerWidthRef.current) {
      containerWidthRef.current = width;
      setContainerWidth(width);
    }
  };

  // Helper to dynamically calculate full slide distance without stale closure issues
  const getMaxSlide = () => {
    const width = containerWidthRef.current || containerWidth;
    return width > 0 ? width - THUMB_SIZE - THUMB_MARGIN * 2 : 280;
  };

  const handleAction = () => {
    const maxSlide = getMaxSlide();
    isCompletedRef.current = true;
    setIsCompleted(true);

    try {
      Vibration.vibrate(50);
    } catch {}

    Animated.timing(translateX, {
      toValue: maxSlide,
      duration: 180,
      useNativeDriver: false,
    }).start(() => {
      onSwipeSuccessRef.current();

      if (resetTimeoutRef.current) {
        clearTimeout(resetTimeoutRef.current);
      }
      resetTimeoutRef.current = setTimeout(() => {
        translateX.setValue(0);
        setIsCompleted(false);
        isCompletedRef.current = false;
      }, 350);
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, gestureState) => {
        if (isCompletedRef.current) return;
        const maxSlide = getMaxSlide();
        const clampedX = Math.max(0, Math.min(gestureState.dx, maxSlide));
        translateX.setValue(clampedX);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (isCompletedRef.current) return;

        const maxSlide = getMaxSlide();
        const completionThreshold = maxSlide * 0.45; // Must slide at least 45% across

        const isSwipedFarEnough = gestureState.dx >= completionThreshold;
        const isFastFlick = gestureState.vx > 0.30 && gestureState.dx > 25;

        if (isSwipedFarEnough || isFastFlick) {
          handleAction();
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            friction: 7,
            tension: 70,
            useNativeDriver: false,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        if (isCompletedRef.current) return;
        Animated.spring(translateX, {
          toValue: 0,
          friction: 7,
          tension: 70,
          useNativeDriver: false,
        }).start();
      },
    })
  ).current;

  // Max slide distance calculation for interpolations (dynamically driven by containerWidth state)
  const currentMaxDistance =
    containerWidth > 0 ? containerWidth - THUMB_SIZE - THUMB_MARGIN * 2 : 280;

  // Foreground expansion width (follows thumb handle as it slides right)
  const foregroundWidth = translateX.interpolate({
    inputRange: [0, Math.max(1, currentMaxDistance)],
    outputRange: [THUMB_SIZE + THUMB_MARGIN * 2, containerWidth || 320],
    extrapolate: 'clamp',
  });

  // Centered label opacity (fades out smoothly as handle slides across)
  const textOpacity = translateX.interpolate({
    inputRange: [0, Math.max(1, currentMaxDistance * 0.45)],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // Centered label scale (shrinks slightly as user slides right)
  const textScale = translateX.interpolate({
    inputRange: [0, Math.max(1, currentMaxDistance * 0.45)],
    outputRange: [1, 0.92],
    extrapolate: 'clamp',
  });

  return (
    <View
      style={[styles.track, { backgroundColor: trackColor }]}
      onLayout={onLayout}
      {...panResponder.panHandlers}
    >
      {/* 1. Sliding Foreground Fill */}
      {foregroundColor !== 'transparent' && (
        <Animated.View
          style={[
            styles.foregroundFill,
            {
              backgroundColor: foregroundColor,
              width: foregroundWidth,
            },
          ]}
        />
      )}

      {/* 2. Dynamic Centered Label Text */}
      <Animated.Text
        pointerEvents="none"
        style={[
          styles.label,
          {
            color: textColor,
            opacity: textOpacity,
            transform: [{ scale: textScale }],
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Animated.Text>

      {/* 3. Draggable Rounded Thumb Knob */}
      <View style={styles.thumbWrapper} pointerEvents="none">
        <Animated.View
          style={[
            styles.thumb,
            {
              transform: [{ translateX }],
            },
          ]}
        >
          {isCompleted ? (
            <Check size={26} color="#ffffff" strokeWidth={3} />
          ) : (
            <ArrowRight size={24} color="#ffffff" strokeWidth={2.8} />
          )}
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    height: TRACK_HEIGHT,
    borderRadius: TRACK_RADIUS,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
  },
  foregroundFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: TRACK_RADIUS,
    zIndex: 1,
  },
  label: {
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
    zIndex: 2,
  },
  thumbWrapper: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    right: 0,
    justifyContent: 'center',
    zIndex: 10,
  },
  thumb: {
    position: 'absolute',
    left: THUMB_MARGIN,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_RADIUS,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 4,
  },
});
