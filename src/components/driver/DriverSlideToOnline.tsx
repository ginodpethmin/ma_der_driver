import { Power } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';

interface DriverSlideToOnlineProps {
  isOnline: boolean;
  onToggleOnline: () => void;
  offlineText?: string;
  onlineText?: string;
}

export const DriverSlideToOnline: React.FC<DriverSlideToOnlineProps> = ({
  isOnline,
  onToggleOnline,
  offlineText = 'You are offline',
  onlineText = 'You are online',
}) => {
  const screenWidth = Dimensions.get('window').width;
  const initialWidth = Math.min(220, Math.round(screenWidth * 0.78));

  const [trackWidth, setTrackWidth] = useState<number>(initialWidth);
  const trackWidthRef = useRef<number>(initialWidth);
  const isSwipingRef = useRef<boolean>(false);
  const translateX = useRef(new Animated.Value(0)).current;

  // Radar ripple waves for online status
  const radar1 = useRef(new Animated.Value(0)).current;
  const radar2 = useRef(new Animated.Value(0)).current;
  const radar3 = useRef(new Animated.Value(0)).current;

  const onToggleRef = useRef(onToggleOnline);
  onToggleRef.current = onToggleOnline;

  const KNOB_SIZE = 52;
  const PADDING = 7;

  const currentW = trackWidthRef.current || trackWidth || initialWidth;

  const getMaxSlideDistance = () => {
    return Math.max(90, currentW - KNOB_SIZE - PADDING * 2);
  };

  // Reset translateX whenever isOnline state changes
  useEffect(() => {
    isSwipingRef.current = false;
    Animated.spring(translateX, {
      toValue: 0,
      friction: 8,
      tension: 80,
      useNativeDriver: true,
    }).start();
  }, [isOnline, translateX]);

  // Sonar radar pulse animation going outward in online status
  useEffect(() => {
    if (!isOnline) {
      radar1.setValue(0);
      radar2.setValue(0);
      radar3.setValue(0);
      return;
    }

    const createRadarWave = (val: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 2200,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const anim1 = createRadarWave(radar1, 0);
    const anim2 = createRadarWave(radar2, 700);
    const anim3 = createRadarWave(radar3, 1400);

    anim1.start();
    anim2.start();
    anim3.start();

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
    };
  }, [isOnline, radar1, radar2, radar3]);

  const onLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    console.log('[DriverSlideToOnline] onLayout: width =', width);
    if (width > 0) {
      trackWidthRef.current = width;
      setTrackWidth(width);
    }
  };

  const handleActionTrigger = () => {
    const maxDistance = getMaxSlideDistance();
    console.log('[DriverSlideToOnline] handleActionTrigger fired, maxDistance =', maxDistance);
    isSwipingRef.current = true;

    Animated.timing(translateX, {
      toValue: maxDistance,
      duration: 130,
      useNativeDriver: true,
    }).start(() => {
      onToggleRef.current();
      Animated.spring(translateX, {
        toValue: 0,
        friction: 8,
        tension: 80,
        useNativeDriver: true,
      }).start(() => {
        isSwipingRef.current = false;
      });
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dx) > 5,
      onMoveShouldSetPanResponderCapture: (_, gestureState) => Math.abs(gestureState.dx) > 5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        isSwipingRef.current = true;
      },
      onPanResponderMove: (_, gestureState) => {
        if (!isSwipingRef.current) return;
        const maxDistance = getMaxSlideDistance();
        const clamped = Math.max(0, Math.min(gestureState.dx, maxDistance));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (!isSwipingRef.current) return;

        const maxDistance = getMaxSlideDistance();
        const threshold = maxDistance * 0.55;
        const isIntentionalSwipe = gestureState.vx > 0.55 && gestureState.dx > maxDistance * 0.35;

        if (gestureState.dx >= threshold || isIntentionalSwipe) {
          handleActionTrigger();
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            friction: 7,
            tension: 80,
            useNativeDriver: true,
          }).start(() => {
            isSwipingRef.current = false;
          });
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(translateX, {
          toValue: 0,
          friction: 7,
          tension: 80,
          useNativeDriver: true,
        }).start(() => {
          isSwipingRef.current = false;
        });
      },
    })
  ).current;

  // Fade out text as knob slides across
  const textOpacity = translateX.interpolate({
    inputRange: [0, 80],
    outputRange: [1, 0.15],
    extrapolate: 'clamp',
  });

  const textTranslateX = translateX.interpolate({
    inputRange: [0, 160],
    outputRange: [0, 14],
    extrapolate: 'clamp',
  });

  const getRadarWaveStyle = (anim: Animated.Value) => ({
    width: currentW,
    transform: [
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.34],
        }),
      },
    ],
    opacity: anim.interpolate({
      inputRange: [0, 0.2, 0.7, 1],
      outputRange: [0.65, 0.45, 0.15, 0],
    }),
  });

  console.log('[DriverSlideToOnline] RENDER: isOnline =', isOnline, 'onlineText =', onlineText);

  return (
    <View style={styles.outerContainer}>
      {/* Radar ripple waves expanding outward in online status */}
      {isOnline && (
        <View pointerEvents="none" style={styles.radarContainer}>
          <Animated.View
            style={[styles.radarWave, getRadarWaveStyle(radar1)]}
          />
          <Animated.View
            style={[styles.radarWave, getRadarWaveStyle(radar2)]}
          />
          <Animated.View
            style={[styles.radarWave, getRadarWaveStyle(radar3)]}
          />
        </View>
      )}

      {/* Main Track Pill Container */}
      <View
        style={[
          styles.track,
          isOnline ? styles.trackOnlineYellow : styles.trackOfflineDark,
        ]}
        onLayout={onLayout}
        {...panResponder.panHandlers}
      >
        {/* Centered Label */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.textContainer,
            {
              opacity: textOpacity,
              transform: [{ translateX: textTranslateX }],
            },
          ]}
        >
          {isOnline ? (
            <Text
              style={styles.labelTextOnline}
              numberOfLines={1}
            >
              {onlineText}
            </Text>
          ) : (
            <Text
              style={styles.labelTextOffline}
              numberOfLines={1}
            >
              {offlineText}
            </Text>
          )}
        </Animated.View>

        {/* Draggable Knob Handle */}
        <Animated.View
          style={[
            styles.knob,
            isOnline ? styles.knobOnline : styles.knobOffline,
            {
              transform: [{ translateX }],
            },
          ]}
        >
          <Power
            size={28}
            color={isOnline ? '#F5C542' : '#2C2C2E'}
            strokeWidth={2.4}
          />
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  radarContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  radarWave: {
    position: 'absolute',
    height: 66,
    borderRadius: 33,
    borderWidth: 2,
    borderColor: 'rgba(245, 197, 66, 0.75)',
    backgroundColor: 'rgba(245, 197, 66, 0.12)',
  },
  track: {
    width: '78%',
    maxWidth: 220,
    height: 66,
    borderRadius: 33,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    zIndex: 5,
  },
  trackOfflineDark: {
    backgroundColor: '#121316',
    borderWidth: 1,
    borderColor: '#23252d',
  },
  trackOnlineYellow: {
    backgroundColor: '#F5C542',
  },
  textContainer: {
    position: 'absolute',
    left: 56,
    right: 8,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  labelTextOffline: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#E5E7EB',
    letterSpacing: -0.3,
  },
  labelTextOnline: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.3,
  },
  knob: {
    position: 'absolute',
    left: 7,
    top: 7,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    zIndex: 20,
  },
  knobOffline: {
    backgroundColor: '#E5E7EB',
  },
  knobOnline: {
    backgroundColor: '#1E2022',
  },
});
