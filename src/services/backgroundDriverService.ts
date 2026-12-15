import * as Location from 'expo-location';
import { AppState } from 'react-native';
import { api } from './api';
import { syncPendingRides } from './rideSyncService';
import { calculateBearing, calculateDistanceMeters, useDriverStore } from '../store/useDriverStore';

export const DRIVER_BACKGROUND_LOCATION_TASK = 'ma-der-driver-background-location';

let TaskManager: typeof import('expo-task-manager') | null = null;
try {
  TaskManager = require('expo-task-manager');
} catch (err: any) {
  console.log('[BackgroundDriver] expo-task-manager native module unavailable:', err?.message);
}

if (TaskManager && typeof TaskManager.defineTask === 'function') {
  try {
    if (!TaskManager.isTaskDefined(DRIVER_BACKGROUND_LOCATION_TASK)) {
      TaskManager.defineTask(DRIVER_BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
        if (error) {
          console.warn('[BackgroundDriver] Location task error:', error.message);
          return;
        }

        const store = useDriverStore.getState();
        if (!store.isOnline) {
          return;
        }

        const locations = (data as { locations?: Location.LocationObject[] } | undefined)?.locations;
        const latest = locations?.[locations.length - 1];

        if (latest?.coords) {
          const prevLoc = store.currentLocation;
          const prevHeading = store.currentHeading;
          const newLat = latest.coords.latitude;
          const newLng = latest.coords.longitude;

          let newHeading = prevHeading;
          if (latest.coords.heading !== null && latest.coords.heading >= 0) {
            newHeading = latest.coords.heading;
          } else if (prevLoc) {
            const dist = calculateDistanceMeters(prevLoc.latitude, prevLoc.longitude, newLat, newLng);
            if (dist >= 3) {
              newHeading = calculateBearing(prevLoc.latitude, prevLoc.longitude, newLat, newLng);
            }
          }

          useDriverStore.setState({
            currentLocation: { latitude: newLat, longitude: newLng },
            currentHeading: newHeading,
          });

          api
            .post('/drivers/location', {
              latitude: newLat,
              longitude: newLng,
              heading: newHeading,
            })
            .catch(() => {});
        }

        // Also sync pending rides while running in background so requests are never missed
        if (AppState.currentState !== 'active') {
          await syncPendingRides();
        }
      });
    }
  } catch (err: any) {
    console.warn('[BackgroundDriver] defineTask warning:', err?.message);
  }
}

/**
 * Starts background location updates (and keeps the driver session active in background on iOS/Android)
 * so the driver continues sending location and receiving ride requests while switching apps.
 */
export async function startBackgroundDriverTracking(): Promise<boolean> {
  if (!TaskManager) {
    return false;
  }

  try {
    const fg = await Location.getForegroundPermissionsAsync();
    if (fg.status !== 'granted') {
      return false;
    }

    const bgCurrent = await Location.getBackgroundPermissionsAsync();
    let bgStatus = bgCurrent.status;
    if (bgStatus !== 'granted') {
      const bgReq = await Location.requestBackgroundPermissionsAsync();
      bgStatus = bgReq.status;
    }

    if (bgStatus !== 'granted') {
      console.warn('[BackgroundDriver] Background location permission not granted; driver background tracking limited.');
      return false;
    }

    const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(
      DRIVER_BACKGROUND_LOCATION_TASK
    ).catch(() => false);
    if (alreadyStarted) {
      return true;
    }

    await Location.startLocationUpdatesAsync(DRIVER_BACKGROUND_LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      distanceInterval: 0,
      timeInterval: 5000,
      deferredUpdatesInterval: 5000,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      activityType: Location.ActivityType.AutomotiveNavigation,
      foregroundService: {
        notificationTitle: 'Ma Der Driver is Online',
        notificationBody: 'Listening for nearby ride requests',
        notificationColor: '#F5C542',
      },
    });

    console.log('[BackgroundDriver] Background location & request sync started.');
    return true;
  } catch (err: any) {
    console.warn('[BackgroundDriver] Failed to start background updates:', err?.message);
    return false;
  }
}

export async function stopBackgroundDriverTracking(): Promise<void> {
  if (!TaskManager) return;

  try {
    const started = await Location.hasStartedLocationUpdatesAsync(
      DRIVER_BACKGROUND_LOCATION_TASK
    ).catch(() => false);
    if (started) {
      await Location.stopLocationUpdatesAsync(DRIVER_BACKGROUND_LOCATION_TASK);
      console.log('[BackgroundDriver] Background location tracking stopped.');
    }
  } catch (err: any) {
    console.warn('[BackgroundDriver] Failed to stop background updates:', err?.message);
  }
}
