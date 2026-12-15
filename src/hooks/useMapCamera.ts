import { useRef, useCallback } from 'react';
import MapView, { Region, EdgePadding } from 'react-native-maps';

export const useMapCamera = (initialPadding?: EdgePadding) => {
  const mapRef = useRef<MapView | null>(null);
  const isMapNativeReady = useRef(false);
  const isLayoutReady = useRef(false);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const handleMapReady = useCallback(() => {
    isMapNativeReady.current = true;
    if (isLayoutReady.current && pendingActionRef.current) {
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      setTimeout(action, 100);
    }
  }, []);

  const handleLayout = useCallback(() => {
    isLayoutReady.current = true;
    if (isMapNativeReady.current && pendingActionRef.current) {
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      setTimeout(action, 100);
    }
  }, []);

  // Dual-stage native camera sync: setCamera + immediate animateCamera
  const centerOnLocation = useCallback(
    (coords: { latitude: number; longitude: number }, zoom = 17.5) => {
      if (!coords?.latitude || !coords?.longitude || Math.abs(coords.latitude) < 0.1) return;

      const execute = () => {
        if (!mapRef.current) return;
        const cameraConfig = {
          center: { latitude: coords.latitude, longitude: coords.longitude },
          zoom,
          pitch: 0,
          heading: 0,
          altitude: 250,
        };

        // Stage 1: Immediate setCamera
        mapRef.current.setCamera(cameraConfig);

        // Stage 2: Smooth 300ms animation to lock perspective
        setTimeout(() => {
          if (mapRef.current) {
            mapRef.current.animateCamera(cameraConfig, { duration: 300 });
          }
        }, 50);
      };

      if (!isMapNativeReady.current || !isLayoutReady.current || !mapRef.current) {
        pendingActionRef.current = execute;
        return;
      }

      execute();
    },
    []
  );

  // Safe coordinate fitting with layout guard
  const fitToCoordinates = useCallback(
    (
      coordinates: { latitude: number; longitude: number }[],
      options?: { edgePadding?: EdgePadding; animated?: boolean }
    ) => {
      if (!coordinates || coordinates.length === 0) return;
      const validCoords = coordinates.filter(
        (c) =>
          c &&
          typeof c.latitude === 'number' &&
          typeof c.longitude === 'number' &&
          Math.abs(c.latitude) > 0.1 &&
          Math.abs(c.longitude) > 0.1
      );
      if (validCoords.length === 0) return;

      const execute = () => {
        if (!mapRef.current) return;
        mapRef.current.fitToCoordinates(validCoords, {
          edgePadding:
            options?.edgePadding ||
            initialPadding || { top: 80, right: 40, bottom: 120, left: 40 },
          animated: options?.animated ?? true,
        });
      };

      if (!isMapNativeReady.current || !isLayoutReady.current || !mapRef.current) {
        pendingActionRef.current = execute;
        return;
      }

      execute();
    },
    [initialPadding]
  );

  // Safe animateToRegion with layout & native ready guard
  const animateToRegion = useCallback(
    (region: Region, duration = 600) => {
      if (!region || Math.abs(region.latitude) < 0.1 || Math.abs(region.longitude) < 0.1) return;

      const execute = () => {
        if (!mapRef.current) return;
        mapRef.current.animateToRegion(region, duration);
      };

      if (!isMapNativeReady.current || !isLayoutReady.current || !mapRef.current) {
        pendingActionRef.current = execute;
        return;
      }

      execute();
    },
    []
  );

  return {
    mapRef,
    isMapNativeReady,
    isLayoutReady,
    handleMapReady,
    handleLayout,
    centerOnLocation,
    fitToCoordinates,
    animateToRegion,
  };
};
