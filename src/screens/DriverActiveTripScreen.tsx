import * as Location from 'expo-location';
import { useNavigation, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  AppStateStatus,
  BackHandler,
  Linking,
  Platform,
  StatusBar,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActiveTripBottomSheet } from '../components/driver/ActiveTripBottomSheet';
import { ActiveTripFloatingControls } from '../components/driver/ActiveTripFloatingControls';
import { ActiveTripMap } from '../components/driver/ActiveTripMap';
import { DriverChatModal } from '../components/driver/DriverChatModal';
import { DriverTripOptionsModal } from '../components/driver/DriverTripOptionsModal';
import { RateRiderModal } from '../components/driver/RateRiderModal';
import { TripCancelledModal } from '../components/driver/TripCancelledModal';
import { useMapCamera } from '../hooks/useMapCamera';
import { api } from '../services/api';
import { fetchRoadPolyline, generateInterpolatedRoadPath, getSnappedRoadLocation, LatLng } from '../services/osrmRouting';
import { useDriverStore } from '../store/useDriverStore';
import { Ride, TripStage } from '../types';

const EMERGENCY_NUMBER = '191';
const PROXIMITY_THRESHOLD_KM = 0.2; // 200 meters (optimal ride-hailing arrival threshold)

function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export const DriverActiveTripScreen: React.FC = () => {
  const router = useRouter();
  const navigation = useNavigation();
  const {
    mapRef,
    handleMapReady: onCameraMapReady,
    handleLayout: onCameraLayout,
    fitToCoordinates,
    animateToRegion,
  } = useMapCamera();
  const insets = useSafeAreaInsets();

  const storeActiveTrip = useDriverStore((s) => s.activeTrip);
  const activeTrip = storeActiveTrip;
  const cancellationNotice = useDriverStore((s) => s.cancellationNotice);
  const clearCancellationNotice = useDriverStore((s) => s.clearCancellationNotice);
  const resetTrip = useDriverStore((s) => s.resetTrip);

  const storeTripStage = useDriverStore((s) => s.tripStage);
  const tripStage: TripStage = storeTripStage;
  const currentLocation = useDriverStore((s) => s.currentLocation);
  const currentHeading = useDriverStore((s) => s.currentHeading);
  const updateTripStage = useDriverStore((s) => s.updateTripStage);
  const updateHeading = useDriverStore((s) => s.updateHeading);

  // If no active trip is in store, redirect immediately back to home screen
  useEffect(() => {
    if (!storeActiveTrip) {
      console.log('[ActiveTrip] No active trip in store, redirecting to home screen');
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    }
  }, [storeActiveTrip, router]);

  // Periodic poll of ride status on backend to catch cancellations even if WebSocket dropped
  useEffect(() => {
    const currentId = storeActiveTrip?.id;
    if (!currentId) {
      return;
    }

    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/rides/${currentId}`);
        if (res.data?.status === 'CANCELLED') {
          console.log('[ActiveTrip] Background poll detected ride CANCELLED status on server');
          const reason =
            res.data?.cancelReason ||
            res.data?.cancel_reason ||
            res.data?.reason ||
            'Rider cancelled the ride';
          useDriverStore.getState().handleRideCancelled(currentId, reason);
        }
      } catch {
        // Silently catch background poll issues
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [storeActiveTrip?.id]);

  const rawDriverLat = currentLocation?.latitude ?? activeTrip?.pickupLat ?? 0;
  const rawDriverLng = currentLocation?.longitude ?? activeTrip?.pickupLng ?? 0;

  const targetLat = activeTrip
    ? (tripStage === 'HEADING_TO_PICKUP' || tripStage === 'ARRIVED'
        ? activeTrip.pickupLat
        : activeTrip.dropoffLat)
    : 0;

  const targetLng = activeTrip
    ? (tripStage === 'HEADING_TO_PICKUP' || tripStage === 'ARRIVED'
        ? activeTrip.pickupLng
        : activeTrip.dropoffLng)
    : 0;

  // Real-time distance in kilometers to destination
  const currentDistanceToTargetKm = (() => {
    if (!activeTrip) return 0;
    if (currentLocation && targetLat !== 0 && targetLng !== 0) {
      return calculateDistanceKm(
        currentLocation.latitude,
        currentLocation.longitude,
        targetLat,
        targetLng
      );
    }
    if (tripStage === 'HEADING_TO_PICKUP') {
      return activeTrip.pickupDistanceAwayKm ?? 1.2;
    }
    return activeTrip.tripDistanceKm ?? activeTrip.distanceKm ?? 3.8;
  })();

  const [sheetHeight, setSheetHeight] = useState<number>(tripStage === 'ARRIVED' ? 320 : 270);

  const [routeCoords, setRouteCoords] = useState<LatLng[]>([]);

  // Always lock driver point to the road polyline, never outside the road
  const snappedDriverLocation = useMemo(() => {
    return getSnappedRoadLocation(
      { latitude: rawDriverLat, longitude: rawDriverLng },
      routeCoords
    );
  }, [rawDriverLat, rawDriverLng, routeCoords]);

  const driverLat = snappedDriverLocation.latitude;
  const driverLng = snappedDriverLocation.longitude;
  const [waitingSeconds, setWaitingSeconds] = useState<number>(180);
  const [isTripOptionsModalVisible, setIsTripOptionsModalVisible] = useState<boolean>(false);
  const [isChatModalVisible, setIsChatModalVisible] = useState<boolean>(false);
  const [isProcessingStep, setIsProcessingStep] = useState<boolean>(false);

  const isMountedRef = useRef<boolean>(true);
  const lastHeadingRef = useRef<number>(0);
  const targetEndTimeRef = useRef<number | null>(null);



  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 1. Stable Camera Recenter with Safe Coordinate Bounding
  const handleRecenter = useCallback(() => {
    if (!activeTrip) return;

    const freshLocation = useDriverStore.getState().currentLocation;
    const rawLat = freshLocation?.latitude ?? activeTrip.pickupLat;
    const rawLng = freshLocation?.longitude ?? activeTrip.pickupLng;
    const snappedLoc = getSnappedRoadLocation(
      { latitude: rawLat, longitude: rawLng },
      routeCoords
    );
    const dLat = snappedLoc.latitude;
    const dLng = snappedLoc.longitude;

    const tLat =
      tripStage === 'HEADING_TO_PICKUP' || tripStage === 'ARRIVED'
        ? activeTrip.pickupLat
        : activeTrip.dropoffLat;

    const tLng =
      tripStage === 'HEADING_TO_PICKUP' || tripStage === 'ARRIVED'
        ? activeTrip.pickupLng
        : activeTrip.dropoffLng;

    const topEdge = Math.max(insets.top + 50, 90);
    const bottomEdge = Math.max(sheetHeight + 30, 140);

    // If we have detailed route points, fit to road polyline
    if (routeCoords.length >= 2) {
      fitToCoordinates(routeCoords, {
        edgePadding: {
          top: topEdge,
          right: 40,
          bottom: bottomEdge,
          left: 40,
        },
        animated: true,
      });
      return;
    }

    // Coordinate Delta calculation
    const latDiff = Math.abs(dLat - tLat);
    const lngDiff = Math.abs(dLng - tLng);

    // If driver and destination are close (<150m), center on driver with close-up street zoom
    if (latDiff < 0.0015 && lngDiff < 0.0015) {
      animateToRegion(
        {
          latitude: dLat - 0.0015,
          longitude: dLng,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        },
        700
      );
    } else {
      fitToCoordinates(
        [
          { latitude: dLat, longitude: dLng },
          { latitude: tLat, longitude: tLng },
        ],
        {
          edgePadding: {
            top: topEdge,
            right: 40,
            bottom: bottomEdge,
            left: 40,
          },
          animated: true,
        }
      );
    }
  }, [activeTrip, tripStage, routeCoords, sheetHeight, insets.top, fitToCoordinates, animateToRegion]);

  const handleMapReady = useCallback(() => {
    onCameraMapReady();
    handleRecenter();
  }, [onCameraMapReady, handleRecenter]);

  const handleLayout = useCallback(() => {
    onCameraLayout();
  }, [onCameraLayout]);

  // 2. Timestamp Countdown Timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    if (tripStage === 'ARRIVED') {
      const TOTAL_WAIT_MS = 180 * 1000;
      targetEndTimeRef.current = Date.now() + TOTAL_WAIT_MS;
      setWaitingSeconds(180);

      const updateRemaining = () => {
        if (!targetEndTimeRef.current) return;
        const diffMs = targetEndTimeRef.current - Date.now();
        const secondsLeft = Math.max(0, Math.ceil(diffMs / 1000));

        if (isMountedRef.current) {
          setWaitingSeconds(secondsLeft);
        }

        if (secondsLeft <= 0 && timer) {
          clearInterval(timer);
        }
      };

      timer = setInterval(updateRemaining, 1000);

      const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
        if (nextAppState === 'active') {
          updateRemaining();
        }
      });

      return () => {
        if (timer) clearInterval(timer);
        subscription.remove();
      };
    } else {
      targetEndTimeRef.current = null;
      setWaitingSeconds(180);
    }
  }, [tripStage]);

  // 3. Disable iOS swipe back gesture & guard against accidental exit during active trip
  useEffect(() => {
    navigation.setOptions({
      gestureEnabled: false,
      fullScreenGestureEnabled: false,
    });

    if (!storeActiveTrip || !!cancellationNotice || tripStage === 'COMPLETED') return;

    const onBackPress = () => {
      Alert.alert(
        'Active Trip in Progress',
        'You are currently on an active trip. Do you need to view trip options or cancel?',
        [
          { text: 'Stay on Trip', style: 'cancel' },
          {
            text: 'Trip Options',
            style: 'destructive',
            onPress: () => {
              if (isMountedRef.current) {
                setIsTripOptionsModalVisible(true);
              }
            },
          },
        ]
      );
      return true;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);

    const unsubscribeBeforeRemove = navigation.addListener('beforeRemove', (e) => {
      if (e.data.action.type === 'GO_BACK' || e.data.action.type === 'POP') {
        e.preventDefault();
        onBackPress();
      }
    });

    return () => {
      backHandler.remove();
      unsubscribeBeforeRemove();
    };
  }, [navigation, storeActiveTrip, cancellationNotice, tripStage]);

  // 4. Compass Watcher
  useEffect(() => {
    let headingSub: Location.LocationSubscription | null = null;
    let isCancelled = false;

    async function startCompassWatcher() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted' && !isCancelled) {
          headingSub = await Location.watchHeadingAsync((headingData) => {
            const magOrTrue =
              headingData.trueHeading >= 0 ? headingData.trueHeading : headingData.magHeading;
            if (magOrTrue >= 0) {
              if (Math.abs(magOrTrue - lastHeadingRef.current) >= 3) {
                lastHeadingRef.current = magOrTrue;
                updateHeading(magOrTrue);
              }
            }
          });
        }
      } catch {
        // Compass unavailable
      }
    }

    startCompassWatcher();

    return () => {
      isCancelled = true;
      if (headingSub) {
        headingSub.remove();
      }
    };
  }, [updateHeading]);

  // 5. GPS-Aware Polyline Loading with real GPS reaction
  const lastFetchedCoordsRef = useRef<{ startLat: number; startLng: number; endLat: number; endLng: number } | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadRoute() {
      if (!activeTrip) return;

      const freshLocation = useDriverStore.getState().currentLocation;

      const destLat =
        tripStage === 'HEADING_TO_PICKUP' || tripStage === 'ARRIVED'
          ? activeTrip.pickupLat
          : activeTrip.dropoffLat;

      const destLng =
        tripStage === 'HEADING_TO_PICKUP' || tripStage === 'ARRIVED'
          ? activeTrip.pickupLng
          : activeTrip.dropoffLng;

      // When heading to pickup, driver starts from their real location (or Vientiane center), NOT destination!
      const dLat = freshLocation?.latitude ?? (currentLocation?.latitude ?? 17.9708);
      const dLng = freshLocation?.longitude ?? (currentLocation?.longitude ?? 102.6186);

      const startPoint: LatLng = { latitude: dLat, longitude: dLng };
      const endPoint: LatLng = { latitude: destLat, longitude: destLng };

      // Check if driver has arrived at the destination point (< 25m)
      const isArrivedAtTarget =
        Math.abs(startPoint.latitude - endPoint.latitude) < 0.00025 &&
        Math.abs(startPoint.longitude - endPoint.longitude) < 0.00025;

      if (isArrivedAtTarget) {
        if (!isCancelled && isMountedRef.current) {
          setRouteCoords([]);
        }
        return;
      }

      // Avoid re-fetching if driver moved less than ~25 meters since last fetch
      const last = lastFetchedCoordsRef.current;
      if (last) {
        const startDiff = Math.hypot(startPoint.latitude - last.startLat, startPoint.longitude - last.startLng);
        const endDiff = Math.hypot(endPoint.latitude - last.endLat, endPoint.longitude - last.endLng);
        if (startDiff < 0.00025 && endDiff < 0.0001) {
          return;
        }
      }

      try {
        const roadPoints = await fetchRoadPolyline(startPoint, endPoint);
        if (!isCancelled && isMountedRef.current && roadPoints && roadPoints.length > 1) {
          lastFetchedCoordsRef.current = {
            startLat: startPoint.latitude,
            startLng: startPoint.longitude,
            endLat: endPoint.latitude,
            endLng: endPoint.longitude,
          };
          setRouteCoords(roadPoints);
        }
      } catch (err) {
        console.warn('[DriverActiveTrip] Route fetch failed:', err);
      }
    }

    loadRoute();

    return () => {
      isCancelled = true;
    };
  }, [tripStage, activeTrip?.id, activeTrip?.pickupLat, activeTrip?.pickupLng, activeTrip?.dropoffLat, activeTrip?.dropoffLng, currentLocation?.latitude, currentLocation?.longitude]);

  // Trigger camera adjustment when route coordinates or trip stage change
  useEffect(() => {
    const timer = setTimeout(() => {
      handleRecenter();
    }, 350);

    return () => clearTimeout(timer);
  }, [handleRecenter, routeCoords.length, tripStage]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleOpenGoogleMaps = async () => {
    if (!activeTrip) return;
    let destLat = activeTrip.pickupLat;
    let destLng = activeTrip.pickupLng;

    if (tripStage === 'ARRIVED' || tripStage === 'IN_TRANSIT') {
      destLat = activeTrip.dropoffLat;
      destLng = activeTrip.dropoffLng;
    }

    const webUrl = `https://www.google.com/maps/dir/?api=1&origin=${driverLat},${driverLng}&destination=${destLat},${destLng}&travelmode=driving`;

    try {
      if (Platform.OS === 'android') {
        const androidIntentUrl = `google.navigation:q=${destLat},${destLng}&mode=d`;
        const canOpen = await Linking.canOpenURL(androidIntentUrl);
        if (canOpen) {
          await Linking.openURL(androidIntentUrl);
          return;
        }
      } else if (Platform.OS === 'ios') {
        const googleMapsAppUrl = `comgooglemaps://?daddr=${destLat},${destLng}&directionsmode=driving`;
        const canOpenGoogle = await Linking.canOpenURL(googleMapsAppUrl);
        if (canOpenGoogle) {
          await Linking.openURL(googleMapsAppUrl);
          return;
        }
      }

      await Linking.openURL(webUrl);
    } catch {
      Linking.openURL(webUrl).catch(() => {
        Alert.alert('Cannot Open Maps', 'Unable to launch maps navigation on this device.');
      });
    }
  };

  const handleSosEmergency = () => {
    if (activeTrip) {
      api.post(`/rides/${activeTrip.id}/sos`, { location: currentLocation }).catch((e) => {
        console.error('[SOS] Backend dispatch alert error:', e);
      });
    }

    Alert.alert(
      '🚨 SOS Emergency Assistance',
      `Are you experiencing an emergency? Tap below to call emergency services (${EMERGENCY_NUMBER}).`,
      [
        {
          text: `Call Emergency (${EMERGENCY_NUMBER})`,
          style: 'destructive',
          onPress: () => {
            Linking.openURL(`tel:${EMERGENCY_NUMBER}`).catch(() => {
              Alert.alert('Dial Failed', `Unable to dial emergency number ${EMERGENCY_NUMBER}.`);
            });
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const getStepSliderLabel = () => {
    const isParcel = activeTrip?.serviceType === 'parcel';
    switch (tripStage) {
      case 'HEADING_TO_PICKUP':
        return isParcel ? 'Slide to Arrive at Pickup' : 'Slide to Arrive';
      case 'ARRIVED':
        return isParcel ? 'Slide to Pick Up Parcel' : 'Slide to Start Trip';
      case 'IN_TRANSIT':
        return isParcel ? 'Slide to Complete Delivery' : 'Slide to Complete Trip';
      default:
        return isParcel ? 'Delivery Completed' : 'Trip Completed';
    }
  };

  const handleFinishCompletedTrip = useCallback(
    (rating?: number) => {
      const completedTripId = useDriverStore.getState().activeTrip?.id;
      console.log('[ActiveTrip] Finishing completed trip and returning to home screen');
      if (typeof rating === 'number' && completedTripId && !completedTripId.startsWith('mock-')) {
        useDriverStore.getState().submitRideRating(completedTripId, rating).catch(() => {});
      }
      useDriverStore.getState().fetchDriverEarnings().catch(() => {});
      useDriverStore.getState().fetchDriverQuests().catch(() => {});
      clearCancellationNotice();
      resetTrip();
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    },
    [clearCancellationNotice, resetTrip, router]
  );

  const handleStepAction = async () => {
    if (isProcessingStep) return;

    const currentStage = useDriverStore.getState().tripStage;
    if (currentStage === 'COMPLETED') {
      handleFinishCompletedTrip();
      return;
    }

    setIsProcessingStep(true);
    console.log(`[ActiveTrip] handleStepAction triggered from stage: ${currentStage}`);

    try {
      switch (currentStage) {
        case 'HEADING_TO_PICKUP':
          await updateTripStage('ARRIVED');
          break;
        case 'ARRIVED':
          await updateTripStage('IN_TRANSIT');
          break;
        case 'IN_TRANSIT':
          await updateTripStage('COMPLETED');
          break;
        default:
          break;
      }
      console.log(`[ActiveTrip] Stage advanced successfully to: ${useDriverStore.getState().tripStage}`);
    } catch (error: any) {
      console.error('[ActiveTrip] Stage update error:', error);
      Alert.alert(
        'Action Failed',
        'Could not update trip stage on the server. Please check your connection and try again.',
        [{ text: 'Retry' }]
      );
    } finally {
      if (isMountedRef.current) {
        setIsProcessingStep(false);
      }
    }
  };

  const fallbackPolyline: LatLng[] = useMemo(() => {
    if (!driverLat || !targetLat) return [];
    return generateInterpolatedRoadPath(
      { latitude: driverLat, longitude: driverLng },
      { latitude: targetLat, longitude: targetLng },
      20
    );
  }, [driverLat, driverLng, targetLat, targetLng]);

  if (!activeTrip) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0f172a' }}>
        <StatusBar barStyle="light-content" />
        <TripCancelledModal
          visible={!!cancellationNotice}
          reason={cancellationNotice?.reason || 'Rider cancelled the trip'}
          riderName={cancellationNotice?.riderName}
          isPendingRequest={false}
          onAcknowledge={() => {
            clearCancellationNotice();
            resetTrip();
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/');
            }
          }}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-slate-50">
      <StatusBar barStyle="dark-content" />



      <ActiveTripMap
        mapRef={mapRef}
        driverLat={driverLat}
        driverLng={driverLng}
        currentHeading={currentHeading}
        activeTrip={activeTrip}
        tripStage={tripStage}
        routeCoords={routeCoords}
        fallbackPolyline={fallbackPolyline}
        targetLat={targetLat}
        targetLng={targetLng}
        sheetHeight={sheetHeight}
        onMapReady={handleMapReady}
        onLayout={handleLayout}
      />

      <ActiveTripFloatingControls
        sheetHeight={sheetHeight}
        onOpenGoogleMaps={handleOpenGoogleMaps}
        onRecenterMap={handleRecenter}
        onSosEmergency={handleSosEmergency}
      />

      <ActiveTripBottomSheet
        activeTrip={activeTrip}
        tripStage={tripStage}
        waitingSeconds={waitingSeconds}
        bottomInset={insets.bottom}
        formatTimer={formatTimer}
        getStepSliderLabel={getStepSliderLabel}
        onStepAction={handleStepAction}
        onContactPassenger={() => setIsChatModalVisible(true)}
        onOpenTripOptionsModal={() => setIsTripOptionsModalVisible(true)}
        onLayoutChange={(height) => {
          if (Math.abs(height - sheetHeight) > 4) {
            setSheetHeight(height);
          }
        }}
        distanceToTargetKm={currentDistanceToTargetKm}
      />

      <DriverChatModal
        visible={isChatModalVisible}
        activeTrip={activeTrip}
        onClose={() => setIsChatModalVisible(false)}
      />

      <DriverTripOptionsModal
        visible={isTripOptionsModalVisible}
        activeTrip={activeTrip}
        bottomInset={insets.bottom}
        onClose={() => setIsTripOptionsModalVisible(false)}
        onCancelTrip={async () => {
          if (activeTrip) {
            try {
              await api.post(`/rides/${activeTrip.id}/cancel`, { reason: 'DRIVER_CANCELED' });
            } catch (e) {
              console.warn('[CancelTrip] Failed to notify backend:', e);
            }
          }
          clearCancellationNotice();
          resetTrip();
          router.replace('/');
        }}
      />

      <RateRiderModal
        visible={tripStage === 'COMPLETED'}
        activeTrip={activeTrip}
        onRateAndFinish={handleFinishCompletedTrip}
      />

      <TripCancelledModal
        visible={!!cancellationNotice}
        reason={
          cancellationNotice?.reason ||
          (activeTrip.serviceType === 'parcel'
            ? 'Sender cancelled the parcel delivery'
            : 'Rider cancelled the trip')
        }
        riderName={
          activeTrip.serviceType === 'parcel'
            ? activeTrip.parcelDetails?.senderName || cancellationNotice?.riderName || activeTrip.riderName
            : cancellationNotice?.riderName || activeTrip.riderName
        }
        isPendingRequest={false}
        isParcel={activeTrip.serviceType === 'parcel'}
        onAcknowledge={() => {
          clearCancellationNotice();
          resetTrip();
          router.replace('/');
        }}
      />
    </View>
  );
};