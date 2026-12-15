import React, { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import Svg, { Path } from 'react-native-svg';
import { useTimeBasedTheme } from '../../hooks/useTimeBasedTheme';
import { generateInterpolatedRoadPath, getSnappedRoadLocation, LatLng } from '../../services/osrmRouting';
import { calculateBearing } from '../../store/useDriverStore';
import { Ride, TripStage } from '../../types';

interface ActiveTripMapProps {
  mapRef: React.RefObject<MapView | null>;
  driverLat: number;
  driverLng: number;
  currentHeading: number;
  activeTrip: Ride;
  tripStage: TripStage;
  routeCoords: LatLng[];
  fallbackPolyline: LatLng[];
  targetLat: number;
  targetLng: number;
  sheetHeight: number;
  onMapReady?: () => void;
  onLayout?: () => void;
}

const ActiveTripMapComponent: React.FC<ActiveTripMapProps> = ({
  mapRef,
  driverLat,
  driverLng,
  currentHeading,
  activeTrip,
  tripStage,
  routeCoords,
  fallbackPolyline,
  targetLat,
  targetLng,
  sheetHeight,
  onMapReady,
  onLayout,
}) => {
  const theme = useTimeBasedTheme();
  const [tracksViewChanges, setTracksViewChanges] = useState<boolean>(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTracksViewChanges(false);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  const rawPolylineCoords =
    routeCoords && routeCoords.length >= 2
      ? routeCoords
      : fallbackPolyline && fallbackPolyline.length >= 2
        ? fallbackPolyline
        : null;

  // Ensure polyline is always a road path or curve, never a 2-point laser cutting through buildings
  const activePolylineCoords = useMemo(() => {
    if (!rawPolylineCoords || rawPolylineCoords.length === 0) return null;
    if (rawPolylineCoords.length === 2) {
      return generateInterpolatedRoadPath(rawPolylineCoords[0], rawPolylineCoords[1], 20);
    }
    return rawPolylineCoords;
  }, [rawPolylineCoords]);

  // Driver point ALWAYS on the road polyline, never outside the road
  const rawDriverPoint: LatLng = {
    latitude: driverLat || activeTrip.pickupLat || 17.9708,
    longitude: driverLng || activeTrip.pickupLng || 102.6186,
  };

  const snappedDriverPoint =
    activePolylineCoords && activePolylineCoords.length >= 2
      ? getSnappedRoadLocation(rawDriverPoint, activePolylineCoords)
      : rawDriverPoint;

  const defaultLat = snappedDriverPoint.latitude;
  const defaultLng = snappedDriverPoint.longitude;

  const roadBearing =
    activePolylineCoords && activePolylineCoords.length >= 2
      ? calculateBearing(
          activePolylineCoords[0].latitude,
          activePolylineCoords[0].longitude,
          activePolylineCoords[1].latitude,
          activePolylineCoords[1].longitude
        )
      : 0;

  const displayHeading = currentHeading || roadBearing || 0;

  // Exact terminus coordinate of the polyline with zero gap
  const destinationCoord =
    activePolylineCoords && activePolylineCoords.length > 0
      ? activePolylineCoords[activePolylineCoords.length - 1]
      : targetLat > 0 && targetLng > 0
        ? { latitude: targetLat, longitude: targetLng }
        : null;

  return (
    <MapView
      key={`trip-map-${theme.theme}`}
      ref={mapRef}
      provider={PROVIDER_GOOGLE}
      userInterfaceStyle={theme.theme}
      style={StyleSheet.absoluteFill}
      onMapReady={onMapReady}
      onLayout={onLayout}
      showsUserLocation={false}
      showsMyLocationButton={false}
      showsCompass={false}
      customMapStyle={theme.mapStyle}
      initialRegion={{
        latitude: defaultLat,
        longitude: defaultLng,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      }}
    >
      {/* Driver Arrow Marker */}
      <Marker
        coordinate={{ latitude: defaultLat, longitude: defaultLng }}
        title="Your Location"
        anchor={{ x: 0.5, y: 0.5 }}
        flat={true}
        rotation={displayHeading}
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

      {/* Destination / Pickup Marker (Locked exactly to the polyline end with no gaps) */}
      {destinationCoord && (
        <Marker
          coordinate={destinationCoord}
          title={tripStage === 'IN_TRANSIT' ? 'Drop-off' : 'Pickup'}
          description={
            tripStage === 'IN_TRANSIT'
              ? activeTrip.dropoffAddress
              : activeTrip.pickupAddress
          }
          anchor={{ x: 0.5, y: 0.9 }}
          tracksViewChanges={tracksViewChanges}
        >
          <View style={{ alignItems: 'center' }}>
            {/* Green Circular Head with White Square */}
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                backgroundColor: '#15803D',
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.25,
                shadowRadius: 3,
                elevation: 4,
              }}
            >
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  backgroundColor: '#FFFFFF',
                }}
              />
            </View>

            {/* Vertical Green Pin Stem */}
            <View
              style={{
                width: 3,
                height: 14,
                backgroundColor: '#15803D',
              }}
            />

            {/* Base Road Anchor: Black Dot with White Center */}
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: '#000000',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: -2,
              }}
            >
              <View
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: '#FFFFFF',
                }}
              />
            </View>
          </View>
        </Marker>
      )}

      {/* Road Polyline */}
      {activePolylineCoords && (
        <Polyline
          coordinates={activePolylineCoords}
          strokeColor="#0066FF"
          strokeWidth={5}
        />
      )}
    </MapView>
  );
};

export const ActiveTripMap = memo(ActiveTripMapComponent);