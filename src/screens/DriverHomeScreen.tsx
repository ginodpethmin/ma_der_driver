import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { usePathname, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTimeBasedTheme } from '../hooks/useTimeBasedTheme';
import { DriverSlideToOnline } from '../components/driver/DriverSlideToOnline';
import { HomeScreenRideOverlay } from '../components/driver/HomeScreenRideOverlay';
import { SafetyToolkitModal } from '../components/driver/SafetyToolkitModal';
import { TrendsPeakTimesModal } from '../components/driver/TrendsPeakTimesModal';
import { EarningsPopupModal } from '../components/driver/EarningsPopupModal';
import { DriverProfileSheet } from '../components/driver/DriverProfileSheet';
import { TripCancelledModal } from '../components/driver/TripCancelledModal';
import { useMapCamera } from '../hooks/useMapCamera';
import { fetchRoadPolyline, generateInterpolatedRoadPath, LatLng } from '../services/osrmRouting';
import { api } from '../services/api';
import { syncPendingRides } from '../services/rideSyncService';
import { useDriverStore } from '../store/useDriverStore';
import { Ride } from '../types';
import { formatCommissionLockDetails } from '../utils/formatters';

export const DriverHomeScreen: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const isAcceptingRef = useRef<boolean>(false);
  const {
    mapRef,
    handleMapReady,
    handleLayout,
    centerOnLocation,
    animateToRegion,
  } = useMapCamera();
  const insets = useSafeAreaInsets();
  const theme = useTimeBasedTheme();

  // Scoped Zustand Selectors
  const isOnline = useDriverStore((s) => s.isOnline);
  const toggleOnline = useDriverStore((s) => s.toggleOnline);
  const incomingRequests = useDriverStore((s) => s.incomingRequests);
  const dismissRequest = useDriverStore((s) => s.dismissRequest);
  const removeIncomingRequest = useDriverStore((s) => s.removeIncomingRequest);
  const acceptDirectOffer = useDriverStore((s) => s.acceptDirectOffer);
  const currentLocation = useDriverStore((s) => s.currentLocation);
  const fetchCurrentLocation = useDriverStore((s) => s.fetchCurrentLocation);
  const dailyEarningsLak = useDriverStore((s) => s.dailyEarningsLak);
  const earningsSummary = useDriverStore((s) => s.earningsSummary);
  const commissionOverview = useDriverStore((s) => s.commissionOverview);
  const fetchDriverEarnings = useDriverStore((s) => s.fetchDriverEarnings);
  const showEarningsPrivacy = useDriverStore((s) => s.showEarningsPrivacy);
  const toggleEarningsPrivacy = useDriverStore((s) => s.toggleEarningsPrivacy);
  const commissionAcct = commissionOverview?.account || earningsSummary?.commissionAccount;
  const isCommissionLocked =
    commissionAcct?.accountStatus === 'LOCKED_COMMISSION' ||
    commissionAcct?.accountStatus === 'SUSPENDED_ADMIN';
  const isCommissionWarning = commissionAcct?.accountStatus === 'WARNING';
  const driverProfile = useDriverStore((s) => s.driverProfile);
  const questsSummary = useDriverStore((s) => s.questsSummary);
  const fetchDriverQuests = useDriverStore((s) => s.fetchDriverQuests);
  const peakZones = useDriverStore((s) => s.peakZones);
  const fetchPeakZones = useDriverStore((s) => s.fetchPeakZones);
  const unreadAdminNotificationCount = useDriverStore((s) => s.unreadAdminNotificationCount);
  const fetchAdminNotifications = useDriverStore((s) => s.fetchAdminNotifications);
  const logoutDriver = useDriverStore((s) => s.logoutDriver);

  const [deviceHeading, setDeviceHeading] = useState<number>(0);
  const [routePolyline, setRoutePolyline] = useState<LatLng[]>([]);

  const formattedEarnings = (dailyEarningsLak || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const cancellationNotice = useDriverStore((s) => s.cancellationNotice);
  const clearCancellationNotice = useDriverStore((s) => s.clearCancellationNotice);
  const [safetyToolkitVisible, setSafetyToolkitVisible] = useState<boolean>(false);
  const [trendsModalVisible, setTrendsModalVisible] = useState<boolean>(false);
  const [earningsPopupVisible, setEarningsPopupVisible] = useState<boolean>(false);
  const [profileSheetVisible, setProfileSheetVisible] = useState<boolean>(false);
  const [tracksViewChanges, setTracksViewChanges] = useState<boolean>(true);
  const [topBarBottom, setTopBarBottom] = useState<number | null>(null);

  useEffect(() => {
    fetchDriverEarnings().catch(() => {});
    fetchDriverQuests().catch(() => {});
    fetchPeakZones().catch(() => {});
    fetchAdminNotifications().catch(() => {});
    const timer = setTimeout(() => {
      setTracksViewChanges(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, [fetchDriverEarnings, fetchDriverQuests, fetchPeakZones, fetchAdminNotifications]);

  const unlockedPromosCount = questsSummary?.unlockedPromosCount ?? 0;
  const hasUnreadBellAlert = unlockedPromosCount > 0 || unreadAdminNotificationCount > 0;

  // Pulse animation for online state
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isOnline) {
      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.06,
            duration: 900,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 900,
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoop.start();
      return () => pulseLoop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isOnline, pulseAnim]);

  // Active incoming request to display on Home Screen map overlay
  const activeIncomingRide = isOnline && incomingRequests.length > 0 ? incomingRequests[0] : null;

  // Proactive Real-Time Pending Rides Sync for Online Driver (foreground polling + immediate resume sync)
  useEffect(() => {
    if (!isOnline) return;

    syncPendingRides().catch(() => {});
    const interval = setInterval(() => {
      syncPendingRides().catch(() => {});
    }, 3000);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && useDriverStore.getState().isOnline) {
        syncPendingRides().catch(() => {});
      }
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [isOnline]);

  // Periodic view heartbeat while an incoming ride request is active on driver screen
  useEffect(() => {
    if (!activeIncomingRide?.id || !isOnline) return;
    const currentRideId = activeIncomingRide.id;
    const currentDriverId = useDriverStore.getState().driverProfile?.id;
    const heartbeat = () => {
      api.post(`/rides/${currentRideId}/view`, { driverId: currentDriverId }).catch(() => {});
    };
    heartbeat();
    const interval = setInterval(heartbeat, 8000);
    return () => clearInterval(interval);
  }, [activeIncomingRide?.id, isOnline]);

  // Initial GPS Location Fetch & Position Watcher
  useEffect(() => {
    let locationSub: Location.LocationSubscription | null = null;
    let isCancelled = false;

    (async () => {
      await fetchCurrentLocation();
      const initialLoc = useDriverStore.getState().currentLocation;
      const isCurrentlyOnline = useDriverStore.getState().isOnline;
      if (initialLoc && isCurrentlyOnline) {
        api.post('/drivers/status', {
          isOnline: true,
          latitude: initialLoc.latitude,
          longitude: initialLoc.longitude,
        }).catch(() => {});
      }

      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted' && !isCancelled) {
          locationSub = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.Balanced,
              distanceInterval: 5,
              timeInterval: 3000,
            },
            (loc) => {
              if (isCancelled) return;
              useDriverStore.setState((state) => ({
                currentLocation: {
                  latitude: loc.coords.latitude,
                  longitude: loc.coords.longitude,
                },
              }));

              // Only update live backend driver location if driver is actively online
              if (useDriverStore.getState().isOnline) {
                api.post('/drivers/location', {
                  latitude: loc.coords.latitude,
                  longitude: loc.coords.longitude,
                  heading: loc.coords.heading || 0,
                }).catch(() => {});
              }
            }
          );
        }
      } catch (e: any) {
        console.warn('[DriverHome] Location watch error:', e?.message);
      }
    })();

    return () => {
      isCancelled = true;
      if (locationSub) {
        locationSub.remove();
      }
    };
  }, [fetchCurrentLocation]);

  // Decoupled Hardware Compass Watcher
  useEffect(() => {
    let headingSub: Location.LocationSubscription | null = null;
    let isCancelled = false;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted' && !isCancelled) {
          headingSub = await Location.watchHeadingAsync((headingData) => {
            const heading =
              headingData.trueHeading >= 0 ? headingData.trueHeading : headingData.magHeading;
            if (heading >= 0) {
              setDeviceHeading(heading);
            }
          });
        }
      } catch (err: any) {
        console.warn('[DriverHome] Heading watch error:', err?.message);
      }
    })();

    return () => {
      isCancelled = true;
      if (headingSub) {
        headingSub.remove();
      }
    };
  }, []);

  // Road-Snapped OSRM Route Calculation for Incoming Ride
  useEffect(() => {
    let isCancelled = false;

    async function loadIncomingRoute() {
      if (!activeIncomingRide) {
        setRoutePolyline([]);
        return;
      }

      const startPoint: LatLng = {
        latitude: activeIncomingRide.pickupLat,
        longitude: activeIncomingRide.pickupLng,
      };
      const endPoint: LatLng = {
        latitude: activeIncomingRide.dropoffLat,
        longitude: activeIncomingRide.dropoffLng,
      };

      const points = await fetchRoadPolyline(startPoint, endPoint);
      if (!isCancelled && points && points.length >= 2) {
        setRoutePolyline(points.length === 2 ? generateInterpolatedRoadPath(startPoint, endPoint, 20) : points);
      }
    }

    loadIncomingRoute();

    return () => {
      isCancelled = true;
    };
  }, [activeIncomingRide?.id, activeIncomingRide?.pickupLat, activeIncomingRide?.dropoffLat]);

  // Camera Framing on Ride Arrival or Location Update (Guarded via useMapCamera)
  useEffect(() => {
    if (activeIncomingRide) {
      animateToRegion(
        {
          latitude: (activeIncomingRide.pickupLat + activeIncomingRide.dropoffLat) / 2 - 0.005,
          longitude: (activeIncomingRide.pickupLng + activeIncomingRide.dropoffLng) / 2,
          latitudeDelta: Math.max(
            Math.abs(activeIncomingRide.pickupLat - activeIncomingRide.dropoffLat) * 1.6,
            0.04
          ),
          longitudeDelta: Math.max(
            Math.abs(activeIncomingRide.pickupLng - activeIncomingRide.dropoffLng) * 1.6,
            0.04
          ),
        },
        800
      );
    } else if (currentLocation) {
      centerOnLocation(currentLocation, 16.5);
    }
  }, [
    activeIncomingRide?.id,
    currentLocation?.latitude,
    currentLocation?.longitude,
    animateToRegion,
    centerOnLocation,
  ]);

  const defaultLat = currentLocation?.latitude || 17.9708;
  const defaultLng = currentLocation?.longitude || 102.6186;

  // Live Admin-configured Peak Zones (with local fallback until API loads)
  const surgeHotspots = useMemo(() => {
    const activeZones = (peakZones || []).filter((z) => z.isActive);
    if (activeZones.length > 0) {
      return activeZones.map((z) => ({
        id: z.id,
        name: z.name,
        surgeMultiplier: z.surgeMultiplier,
        latitude: z.latitude,
        longitude: z.longitude,
      }));
    }
    const lat = currentLocation?.latitude || defaultLat;
    const lng = currentLocation?.longitude || defaultLng;
    return [
      { id: 'surge-1', name: 'High Demand', surgeMultiplier: 1.4, latitude: lat + 0.009, longitude: lng - 0.007 },
      { id: 'surge-2', name: 'Busy Zone', surgeMultiplier: 1.3, latitude: lat + 0.015, longitude: lng + 0.011 },
    ];
  }, [peakZones, currentLocation?.latitude, currentLocation?.longitude, defaultLat, defaultLng]);

  const handleRecenter = useCallback(async () => {
    await fetchCurrentLocation();
    const fresh = useDriverStore.getState().currentLocation;
    if (fresh) {
      centerOnLocation(fresh, 16.5);
    }
  }, [centerOnLocation, fetchCurrentLocation]);

  // Safety Toolkit Button Handler
  const handleOpenSafety = () => {
    Alert.alert(
      'Safety Toolkit',
      'Need emergency support or assistance while driving?',
      [
        { text: '911 Emergency Call', style: 'destructive', onPress: () => {} },
        { text: 'Share Live Trip with Family', onPress: () => {} },
        { text: '24/7 Driver Support', onPress: () => {} },
        { text: 'Close', style: 'cancel' },
      ]
    );
  };

  // Preferences Slider Button Handler
  const handleOpenPreferences = () => {
    Alert.alert(
      'Driving Preferences',
      'Manage ride types, trip requests, and destination filters.',
      [
        { text: 'Set Destination Mode', onPress: () => {} },
        { text: 'Auto-Accept Rides: OFF', onPress: () => {} },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  // Surge / Busy Times Button Handler
  const handleOpenSurgeTrends = () => {
    Alert.alert(
      'Demand & Surge Trends',
      'High ride demand detected in your surrounding areas (+20% fare opportunities).',
      [{ text: 'Got it' }]
    );
  };

  // Opportunities / Inbox Button Handler
  const handleOpenInbox = () => {
    Alert.alert('Opportunities & Updates', 'You have no unread notifications or scheduled rides.');
  };

  // Direct Accept Ride Flow: Driver immediately claims the trip at upfront fixed fare
  const handleAcceptRide = async (rideId: string) => {
    if (isAcceptingRef.current) return;
    isAcceptingRef.current = true;
    try {
      const success = await acceptDirectOffer(rideId);
      if (success) {
        if (pathnameRef.current !== '/trip') {
          router.navigate('/trip');
        }
      } else {
        Alert.alert('Trip Unavailable', 'This ride has already been accepted by another driver.');
      }
    } catch (err: any) {
      Alert.alert('Accept Failed', err?.message || 'Could not accept trip. Please try again.');
    } finally {
      isAcceptingRef.current = false;
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.screenBg }]}>
      <StatusBar barStyle={theme.statusBarStyle} />

      {/* Main Map View */}
      <MapView
        key={`home-map-${theme.theme}`}
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        userInterfaceStyle={theme.theme}
        onMapReady={handleMapReady}
        onLayout={handleLayout}
        style={StyleSheet.absoluteFill}
        showsUserLocation={false}
        showsMyLocationButton={false}
        showsCompass={false}
        customMapStyle={theme.mapStyle}
        initialRegion={{
          latitude: defaultLat,
          longitude: defaultLng,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        }}
      >
        {/* Driver GPS Location Marker */}
        <Marker
          coordinate={{
            latitude: currentLocation?.latitude || defaultLat,
            longitude: currentLocation?.longitude || defaultLng,
          }}
          anchor={{ x: 0.5, y: 0.5 }}
          flat={true}
          rotation={deviceHeading}
          title="Your Location"
          tracksViewChanges={tracksViewChanges}
        >
          <View
            style={{
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.35,
              shadowRadius: 3,
              elevation: 5,
            }}
          >
            <Svg width={32} height={36} viewBox="0 0 24 28" fill="none">
              {/* Outer Crisp White Contour Border */}
              <Path
                d="M12 2L3 24L12 18.5L21 24L12 2Z"
                stroke="#FFFFFF"
                strokeWidth={2.8}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {/* Left Wing (Deep Royal Blue) */}
              <Path
                d="M12 2L3 24L12 18.5V2Z"
                fill="#1D4ED8"
              />
              {/* Right Wing (Vibrant Light Blue) */}
              <Path
                d="M12 2L21 24L12 18.5V2Z"
                fill="#3B82F6"
              />
            </Svg>
          </View>
        </Marker>

        {/* Live Peak / Surge Zones from Super Admin */}
        {!activeIncomingRide &&
          surgeHotspots.map((spot) => (
            <Marker
              key={spot.id}
              coordinate={{ latitude: spot.latitude, longitude: spot.longitude }}
              title={spot.name}
              description={`${spot.surgeMultiplier.toFixed(1)}x demand area`}
              tracksViewChanges={tracksViewChanges}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View style={styles.surgeMarkerContainer}>
                <Ionicons name="flame" size={16} color="#FFFFFF" />
                <Text style={styles.surgeMultiplierText}>{spot.surgeMultiplier.toFixed(1)}x</Text>
              </View>
            </Marker>
          ))}

        {/* Active Incoming Ride Route & Pins */}
        {activeIncomingRide && (
          <>
            <Marker
              coordinate={{
                latitude: activeIncomingRide.pickupLat,
                longitude: activeIncomingRide.pickupLng,
              }}
              title="Pickup"
              description={activeIncomingRide.pickupAddress}
              tracksViewChanges={tracksViewChanges}
            >
              <View style={styles.pickupMapPin}>
                <View style={styles.pickupMapPinInner} />
              </View>
            </Marker>

            <Marker
              coordinate={{
                latitude: activeIncomingRide.dropoffLat,
                longitude: activeIncomingRide.dropoffLng,
              }}
              title="Destination"
              description={activeIncomingRide.dropoffAddress}
              tracksViewChanges={tracksViewChanges}
            >
              <View style={styles.dropoffMapPin} />
            </Marker>

            {routePolyline.length >= 2 && (
              <Polyline coordinates={routePolyline} strokeColor="#1D70F7" strokeWidth={5} />
            )}
          </>
        )}
      </MapView>

      {/* Top Header Control Bar: Avatar (Left) | Earnings (Center) | Notifications (Right) */}
      <View
        style={[styles.topBarContainer, { top: Math.max(insets.top + 8, 20) }]}
        pointerEvents="box-none"
        onLayout={(e) => {
          const { y, height } = e.nativeEvent.layout;
          const nextBottom = Math.ceil(y + height);
          setTopBarBottom((prev) => (prev === nextBottom ? prev : nextBottom));
        }}
      >
        {/* Left: Driver Profile Avatar (Unified Account & Settings Hub) */}
        <TouchableOpacity
          onPress={() => setProfileSheetVisible(true)}
          style={[styles.avatarCircleBtn, { backgroundColor: theme.floatingBtnBg }]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Open Driver Profile and Settings"
        >
          <Image
            source={{
              uri:
                driverProfile?.avatarUrl ||
                'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&h=150&auto=format&fit=crop&q=80',
            }}
            resizeMode="cover"
            style={[styles.avatarImage, { borderColor: theme.avatarBorderColor }]}
          />
        </TouchableOpacity>

        {/* Center: Dark/Light Glass Earnings Card with LAK and Today */}
        <TouchableOpacity
          onPress={() => setEarningsPopupVisible(true)}
          style={[
            styles.earningsGlassCard,
            { backgroundColor: theme.headerCardBg, borderColor: theme.headerCardBorder },
          ]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Daily Earnings"
        >
          <View style={[styles.earningsAmountPill, { backgroundColor: theme.earningsPillBg }]}>
            <Text style={[styles.currencyCodeText, { color: theme.currencyCodeColor }]}>LAK</Text>
            <Text style={[styles.earningsValueText, { color: theme.earningsValueColor }]}>
              {showEarningsPrivacy ? formattedEarnings : '••••'}
            </Text>
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                toggleEarningsPrivacy();
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={{ marginLeft: 6 }}
              accessibilityRole="button"
              accessibilityLabel={showEarningsPrivacy ? 'Hide earnings' : 'Show earnings'}
            >
              <Ionicons
                name={showEarningsPrivacy ? 'eye' : 'eye-off'}
                size={15}
                color={theme.currencyCodeColor}
              />
            </TouchableOpacity>
          </View>
          <View style={styles.earningsTodayRow}>
            <Ionicons name="cash" size={14} color={theme.prefButtonIconColor} />
            <Text style={[styles.earningsTodayText, { color: theme.todayTextColor }]}>Today</Text>
          </View>
        </TouchableOpacity>

        {/* Right: Notifications, Updates & Notices Button */}
        <TouchableOpacity
          onPress={() => router.push('/notices')}
          style={[
            styles.notificationCircleBtn,
            { backgroundColor: theme.prefButtonBg, borderColor: theme.prefButtonBorder },
          ]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Open Notifications and Updates"
        >
          <Ionicons name="notifications" size={22} color={theme.prefButtonIconColor} />
          {hasUnreadBellAlert ? (
            <View
              style={[
                styles.notifDot,
                {
                  backgroundColor: '#EF4444',
                  borderColor: theme.prefButtonBg,
                },
              ]}
            />
          ) : null}
        </TouchableOpacity>
      </View>

      {/* Commission Lock / Warning Pill Banner */}
      {(isCommissionLocked || isCommissionWarning) && !activeIncomingRide
        ? (() => {
            const notice = formatCommissionLockDetails(commissionAcct);
            return (
              <TouchableOpacity
                onPress={() => router.push('/commission')}
                activeOpacity={0.9}
                style={{
                  position: 'absolute',
                  top: (topBarBottom ?? Math.max(insets.top + 8, 20) + 84) + 12,
                  left: 16,
                  right: 16,
                  zIndex: 48,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingHorizontal: 14,
                  paddingVertical: 11,
                  borderRadius: 16,
                  backgroundColor: isCommissionLocked ? '#991b1b' : '#92400e',
                  borderWidth: 1,
                  borderColor: isCommissionLocked ? '#f87171' : '#fbbf24',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                  elevation: 8,
                }}
              >
                <Ionicons
                  name={isCommissionLocked ? 'lock-closed' : 'time'}
                  size={18}
                  color="#ffffff"
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 13 }}>
                    {notice.title}
                  </Text>
                  <Text
                    style={{ color: 'rgba(255,255,255,0.9)', fontSize: 11.5, marginTop: 2 }}
                    numberOfLines={3}
                  >
                    {notice.reason}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#ffffff" />
              </TouchableOpacity>
            );
          })()
        : null}

      {/* Incoming Ride Card Overlay (when ride request arrives) */}
      {activeIncomingRide && (
        <View
          style={[
            styles.rideOverlayContainer,
            { paddingBottom: Math.max(insets.bottom + 12, 20) },
          ]}
          pointerEvents="box-none"
        >
          <HomeScreenRideOverlay
            key={activeIncomingRide.id}
            ride={activeIncomingRide}
            onAccept={handleAcceptRide}
            onDismiss={(id) => dismissRequest(id, activeIncomingRide?.offerFareLak)}
          />
        </View>
      )}

      {/* Default Controls (When no incoming ride card) matching screenshot */}
      {!activeIncomingRide && (
        <>
          {/* Floating Safety Toolkit Shield Button (Bottom Left) */}
          <TouchableOpacity
            style={[
              styles.floatingSafetyBtn,
              {
                bottom: Math.max(insets.bottom + 104, 114),
                backgroundColor: theme.floatingBtnBg,
                borderColor: theme.floatingBtnBorder,
                shadowOpacity: theme.floatingBtnShadowOpacity,
              },
            ]}
            onPress={() => setSafetyToolkitVisible(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Safety Toolkit"
          >
            <Ionicons name="shield" size={24} color={theme.prefButtonIconColor} />
          </TouchableOpacity>

          {/* Floating Trends & Peak Times Button (Bottom Right - Above Recenter) */}
          <TouchableOpacity
            style={[
              styles.floatingTrendsBtn,
              {
                bottom: Math.max(insets.bottom + 172, 182),
                backgroundColor: theme.floatingBtnBg,
                borderColor: theme.floatingBtnBorder,
                shadowOpacity: theme.floatingBtnShadowOpacity,
              },
            ]}
            onPress={() => setTrendsModalVisible(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Traffic & Peak Times Trends"
          >
            <Ionicons name="flame" size={22} color={theme.prefButtonIconColor} />
          </TouchableOpacity>

          {/* Floating Recenter Map Button (Bottom Right) */}
          <TouchableOpacity
            style={[
              styles.floatingRecenterBtn,
              {
                bottom: Math.max(insets.bottom + 104, 114),
                backgroundColor: theme.floatingBtnBg,
                borderColor: theme.floatingBtnBorder,
                shadowOpacity: theme.floatingBtnShadowOpacity,
              },
            ]}
            onPress={handleRecenter}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Recenter Map"
          >
            <Ionicons name="navigate" size={22} color={theme.prefButtonIconColor} />
          </TouchableOpacity>

          <View
            style={[
              styles.sliderPositionWrapper,
              { bottom: Math.max(insets.bottom + 20, 28) },
            ]}
          >
            <DriverSlideToOnline
              isOnline={isOnline}
              onToggleOnline={() => toggleOnline(!isOnline)}
              offlineText="You are offline"
              onlineText="You are online"
            />
          </View>
        </>
      )}

      {/* Safety Toolkit Bottom Sheet */}
      <SafetyToolkitModal
        visible={safetyToolkitVisible}
        onClose={() => setSafetyToolkitVisible(false)}
      />

      {/* Trends & Peak Times Bottom Sheet */}
      <TrendsPeakTimesModal
        visible={trendsModalVisible}
        onClose={() => setTrendsModalVisible(false)}
      />

      {/* Top Earnings Summary Popup Sheet */}
      <EarningsPopupModal
        visible={earningsPopupVisible}
        onClose={() => setEarningsPopupVisible(false)}
      />

      {/* Unified Left-Sliding Profile, Features & Settings Sheet */}
      <DriverProfileSheet
        visible={profileSheetVisible}
        onClose={() => setProfileSheetVisible(false)}
        onOpenSafety={() => setSafetyToolkitVisible(true)}
        onLogout={async () => {
          await logoutDriver();
        }}
      />

      {/* Ride Cancellation Notification Modal */}
      <TripCancelledModal
        visible={!!cancellationNotice}
        reason={cancellationNotice?.reason || 'Rider cancelled the ride request'}
        riderName={cancellationNotice?.riderName}
        isPendingRequest={true}
        onAcknowledge={() => {
          clearCancellationNotice();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0c192c',
  },

  avatarCircleBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 8,
  },
  avatarImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
  },
  earningsGlassCard: {
    backgroundColor: 'rgba(30, 32, 36, 0.90)',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  earningsAmountPill: {
    backgroundColor: 'rgba(15, 17, 20, 0.65)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  currencyCodeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#8E9AA8',
    marginRight: 5,
    letterSpacing: 0.2,
  },
  earningsValueText: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  earningsTodayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    gap: 6,
  },
  earningsTodayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  notificationCircleBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(30, 32, 36, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8,
  },
  notifDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  preferencesCircleBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(30, 32, 36, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8,
  },
  driverPuckOuter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
  },
  topBarContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 50,
  },
  iconCircleButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
  },
  earningsPill: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
  },
  earningsTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  earningsText: {
    color: '#0f172a',
    fontWeight: '900',
    fontSize: 17,
    letterSpacing: 0.5,
  },
  eyeIconWrapper: {
    marginLeft: 6,
    padding: 2,
  },
  todayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  todayText: {
    color: '#6b7280',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 4,
  },
  verticalProfileContainer: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarImage: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 5,
  },
  ratingBadgeBelow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    marginTop: -8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
  },
  ratingTextBelow: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 10,
    marginLeft: 2,
  },

  // Map elements
  driverArrowContainer: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupMapPin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#1D70F7',
  },
  pickupMapPinInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#1D70F7',
  },
  dropoffMapPin: {
    width: 14,
    height: 14,
    backgroundColor: '#ffffff',
    borderWidth: 3,
    borderColor: '#ef4444',
  },

  // Surge / Demand Bubble Markers matching reference
  surgeMarkerContainer: {
    paddingHorizontal: 9,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1C1C1E',
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  surgeMultiplierText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },

  // Floating Controls (Left: Safety Shield)
  floatingShieldBtn: {
    position: 'absolute',
    left: 18,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    zIndex: 45,
  },

  // Floating Controls (Right: Stack of 3)
  floatingRightStack: {
    position: 'absolute',
    right: 18,
    alignItems: 'center',
    zIndex: 45,
  },
  floatingCircleBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },

  // Floating Safety Toolkit Circular Button (Bottom Left)
  floatingSafetyBtn: {
    position: 'absolute',
    left: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(30, 32, 36, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 50,
  },

  // Floating Trends & Peak Times Circular Button (Bottom Right - Above Recenter)
  floatingTrendsBtn: {
    position: 'absolute',
    right: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(30, 32, 36, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 50,
  },

  // Floating Recenter Map Circular Button (Bottom Right)
  floatingRecenterBtn: {
    position: 'absolute',
    right: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(30, 32, 36, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 50,
  },

  // Bottom Floating Slidable Button Wrapper
  sliderPositionWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 60,
  },

  // Bottom Card
  bottomSheetCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    zIndex: 50,
  },
  bottomBarSideBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBarCenterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomStatusText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.2,
  },
  onlineDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#10B981',
    marginRight: 8,
  },

  // Incoming ride request overlay
  rideOverlayContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    zIndex: 70,
  },
});