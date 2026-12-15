import Constants from 'expo-constants';
import { AppState, Platform } from 'react-native';
import { api, getAuthToken } from './api';
import { Ride } from '../types';
import { getParcelHandlingSummary } from '../utils/parcelFormatters';

let Notifications: typeof import('expo-notifications') | null = null;
try {
  Notifications = require('expo-notifications');
} catch (err: any) {
  console.log('[NotificationService] expo-notifications native module unavailable:', err?.message);
}

const RIDE_REQUEST_CHANNEL_ID = 'ride-requests';
const notifiedRideSignatures = new Set<string>();
let isInitialized = false;

if (Notifications && typeof Notifications.setNotificationHandler === 'function') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        const data = (notification?.request?.content?.data || {}) as Record<string, any>;
        const cat = String(data?.category || '').toUpperCase();
        const suppress =
          String(data?.suppressForegroundAlert || '').toLowerCase() === 'true' ||
          cat === 'COMMISSION_ALERT' ||
          cat === 'COMMISSION_UNLOCKED' ||
          cat === 'COMMISSION_WARNING';
        if (suppress) {
          return {
            shouldShowBanner: false,
            shouldShowList: false,
            shouldPlaySound: false,
            shouldSetBadge: false,
          };
        }
        return {
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        };
      },
    });
  } catch (err: any) {
    console.warn('[NotificationService] setNotificationHandler warning:', err?.message);
  }
}

/** Initializes notification channel and requests user notification permissions. */
export async function initDriverNotifications(): Promise<boolean> {
  if (!Notifications) return false;

  try {
    if (!isInitialized && Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(RIDE_REQUEST_CHANNEL_ID, {
        name: 'Ride Requests',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 450, 150, 450],
        sound: 'default',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
    isInitialized = true;

    const current = await Notifications.getPermissionsAsync();
    if (current.status === 'granted') {
      return true;
    }

    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
    return requested.status === 'granted';
  } catch (err: any) {
    console.warn('[NotificationService] Permission/channel setup warning:', err?.message);
    return false;
  }
}

/**
 * Triggers an immediate local notification when a ride request arrives while the
 * driver app is backgrounded or inactive, deduplicated per ride ID and fare.
 */
export async function notifyIncomingRideInBackground(ride: Ride): Promise<void> {
  if (!Notifications || AppState.currentState === 'active') return;

  const fare = Number(ride.offerFareLak || ride.finalFareLak || 0);
  const signature = `${ride.id}:${fare}`;
  if (notifiedRideSignatures.has(signature)) {
    return;
  }
  notifiedRideSignatures.add(signature);

  if (notifiedRideSignatures.size > 100) {
    const first = notifiedRideSignatures.values().next().value;
    if (first) notifiedRideSignatures.delete(first);
  }

  try {
    const formattedFare = fare > 0 ? `₭ ${fare.toLocaleString()} LAK` : 'New Offer';
    const isParcel = ride.serviceType === 'parcel';
    const handling = isParcel ? getParcelHandlingSummary(ride.parcelDetails) : null;
    const hasCareBonus = Boolean(handling && handling.totalHandlingFeeLak > 0);

    const title = isParcel
      ? hasCareBonus
        ? `📦 Parcel Delivery • ${formattedFare} (+₭ ${handling!.totalHandlingFeeLak.toLocaleString()} Care Bonus)`
        : `📦 New Parcel Delivery • ${formattedFare}`
      : `New Ride Request • ${formattedFare}`;
    const routeLine = `${ride.pickupAddress || 'Pickup'} → ${ride.dropoffAddress || 'Destination'}`;
    const body = hasCareBonus
      ? `Extra +₭ ${handling!.totalHandlingFeeLak.toLocaleString()} paid for ${handling!.labelText} • ${routeLine}`
      : routeLine;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        data: {
          rideId: ride.id,
          serviceType: ride.serviceType || 'ride',
          ...(hasCareBonus
            ? {
                handlingFeeLak: handling!.totalHandlingFeeLak,
                handlingFlags: handling!.labelText,
              }
            : {}),
        },
        ...(Platform.OS === 'android' ? { channelId: RIDE_REQUEST_CHANNEL_ID } : {}),
      },
      trigger: null,
    });
  } catch (err: any) {
    console.warn('[NotificationService] Failed to schedule ride notification:', err?.message);
  }
}

export function clearRideNotificationSignature(rideId: string): void {
  for (const key of Array.from(notifiedRideSignatures)) {
    if (key.startsWith(`${rideId}:`)) {
      notifiedRideSignatures.delete(key);
    }
  }
}

let uploadedPushToken: string | null = null;

/**
 * Obtains the Expo/native device push token (on real devices with push entitlements)
 * and registers it with the Ma Der backend so locked/killed apps wake up for rides.
 */
export async function registerDriverPushToken(): Promise<string | null> {
  if (!Notifications || !getAuthToken()) return null;
  try {
    const projectId =
      (Constants.expoConfig as any)?.extra?.eas?.projectId ||
      (Constants as any)?.easConfig?.projectId;

    let tokenStr: string | null = null;
    if (typeof Notifications.getExpoPushTokenAsync === 'function') {
      try {
        const res = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined
        );
        tokenStr = res?.data || null;
      } catch {
        // Fallback to raw device push token if EAS projectId is not configured
      }
    }

    if (!tokenStr && typeof Notifications.getDevicePushTokenAsync === 'function') {
      try {
        const raw = await Notifications.getDevicePushTokenAsync();
        if (typeof raw?.data === 'string' && raw.data) {
          tokenStr = raw.data;
        }
      } catch {}
    }

    if (!tokenStr || tokenStr === uploadedPushToken) {
      return tokenStr;
    }

    await api.put('/users/push-token', {
      token: tokenStr,
      platform: Platform.OS,
    });
    uploadedPushToken = tokenStr;
    return tokenStr;
  } catch (err: any) {
    // Gracefully skip on iOS Simulator where APNs entitlements aren't active
    console.log('[NotificationService] Push token registration skipped:', err?.message);
    return null;
  }
}
