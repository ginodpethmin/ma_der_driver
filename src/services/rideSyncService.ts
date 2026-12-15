import { AppState, Vibration } from 'react-native';
import { api } from './api';
import { notifyIncomingRideInBackground } from './notificationService';
import { playRideRequestSound } from './soundService';
import { calculateDistanceMeters, useDriverStore } from '../store/useDriverStore';
import { DriverParcelDetails, Ride } from '../types';

let activeSyncPromise: Promise<void> | null = null;

function parseParcelDetails(raw: any): DriverParcelDetails | null {
  if (!raw) return null;
  let obj: any = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object') return null;

  return {
    size: typeof obj.size === 'string' ? obj.size : undefined,
    weightLabel: typeof obj.weightLabel === 'string' ? obj.weightLabel : obj.weight_label,
    customWeightKg:
      typeof obj.customWeightKg === 'string' ? obj.customWeightKg : obj.custom_weight_kg,
    itemCategory:
      typeof obj.itemCategory === 'string' ? obj.itemCategory : obj.item_category,
    senderName: typeof obj.senderName === 'string' ? obj.senderName : obj.sender_name,
    senderPhone: typeof obj.senderPhone === 'string' ? obj.senderPhone : obj.sender_phone,
    pickupNote: typeof obj.pickupNote === 'string' ? obj.pickupNote : obj.pickup_note,
    recipientName:
      typeof obj.recipientName === 'string' ? obj.recipientName : obj.recipient_name,
    recipientPhone:
      typeof obj.recipientPhone === 'string' ? obj.recipientPhone : obj.recipient_phone,
    dropoffNote: typeof obj.dropoffNote === 'string' ? obj.dropoffNote : obj.dropoff_note,
    isFragile: Boolean(obj.isFragile ?? obj.is_fragile),
    keepUpright: Boolean(obj.keepUpright ?? obj.keep_upright),
    fragileFeeLak: Number(obj.fragileFeeLak ?? obj.fragile_fee_lak ?? 0) || undefined,
    keepUprightFeeLak: Number(obj.keepUprightFeeLak ?? obj.keep_upright_fee_lak ?? 0) || undefined,
    handlingFeeLak: Number(obj.handlingFeeLak ?? obj.handling_fee_lak ?? 0) || undefined,
    payer: obj.payer === 'receiver' ? 'receiver' : 'sender',
    driverNote: typeof obj.driverNote === 'string' ? obj.driverNote : obj.driver_note,
  };
}

/** Normalizes raw backend REST or WebSocket ride payloads into the driver store Ride shape. */
export function formatIncomingRidePayload(
  raw: any,
  driverLocation?: { latitude: number; longitude: number } | null
): Ride | null {
  if (!raw || !raw.id) return null;

  const pickupLat = Number(raw.pickupLat ?? raw.pickup_lat ?? raw.pickup?.latitude ?? 0);
  const pickupLng = Number(raw.pickupLng ?? raw.pickup_lng ?? raw.pickup?.longitude ?? 0);
  if (pickupLat === 0 || pickupLng === 0) return null;

  const dropoffLat = Number(raw.dropoffLat ?? raw.dropoff_lat ?? raw.destination?.latitude ?? 0);
  const dropoffLng = Number(raw.dropoffLng ?? raw.dropoff_lng ?? raw.destination?.longitude ?? 0);

  let pickupDistanceAwayKm = Number(raw.pickupDistanceAwayKm ?? raw.pickup_distance_away_km ?? 0);
  if (driverLocation && pickupLat && pickupLng) {
    const distM = calculateDistanceMeters(
      driverLocation.latitude,
      driverLocation.longitude,
      pickupLat,
      pickupLng
    );
    pickupDistanceAwayKm = Number((distM / 1000).toFixed(1));
  }

  const offerFareLak = Number(
    raw.offerFareLak ??
      raw.offer_fare_lak ??
      raw.estimatedFareLAK ??
      raw.estimated_fare_lak ??
      0
  );

  const rawServiceType = String(raw.serviceType ?? raw.service_type ?? 'ride').toLowerCase();
  const serviceType: 'ride' | 'parcel' =
    rawServiceType === 'parcel' ? 'parcel' : 'ride';
  const parcelDetails =
    serviceType === 'parcel'
      ? parseParcelDetails(raw.parcelDetails ?? raw.parcel_details)
      : null;

  const rawRiderName = raw.riderName ?? raw.rider_name ?? raw.rider?.name;
  const resolvedRiderName =
    serviceType === 'parcel' && parcelDetails?.senderName && (!rawRiderName || rawRiderName === 'Passenger')
      ? parcelDetails.senderName
      : rawRiderName || (serviceType === 'parcel' ? 'Sender' : 'Passenger');
  const resolvedRiderPhone =
    raw.riderPhone ??
    raw.rider_phone ??
    raw.rider?.phone ??
    (serviceType === 'parcel' ? parcelDetails?.senderPhone ?? '' : '');

  return {
    id: String(raw.id),
    riderId: String(raw.riderId ?? raw.rider_id ?? ''),
    status: raw.status ?? 'PENDING',
    serviceType,
    parcelDetails,
    pickupAddress:
      raw.pickupAddress ??
      raw.pickup_address ??
      raw.pickup?.address ??
      raw.pickup?.name ??
      'Pickup Location',
    pickupLat,
    pickupLng,
    dropoffAddress:
      raw.dropoffAddress ??
      raw.dropoff_address ??
      raw.destination?.address ??
      raw.destination?.name ??
      'Dropoff Destination',
    dropoffLat,
    dropoffLng,
    offerFareLak,
    finalFareLak: Number(
      raw.finalFareLak ?? raw.final_fare_lak ?? offerFareLak
    ),
    riderName: resolvedRiderName,
    riderPhone: resolvedRiderPhone,
    riderRating: Number(raw.riderRating ?? raw.rider_rating ?? raw.rider?.rating ?? 5.0),
    vehicleType: String(raw.vehicleType ?? raw.vehicle_type ?? 'CAR').toUpperCase(),
    distanceKm: Number(raw.distanceKm ?? raw.distance_km ?? 5.0),
    pickupDistanceAwayKm,
  };
}

/**
 * Fetches active pending rides from the backend and merges any unseen/updated offers
 * into the driver store. Deduplicates concurrent calls across timers, resume, and background tasks.
 */
export async function syncPendingRides(): Promise<void> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    try {
      const store = useDriverStore.getState();
      if (!store.isOnline) return;

      const driverId = store.driverProfile?.id;
      const res = await api.get('/rides/pending', {
        params: { driverId },
      });

      const rides = res.data?.rides;
      if (!Array.isArray(rides)) return;

      const latestStore = useDriverStore.getState();
      if (!latestStore.isOnline) return;

      for (const raw of rides) {
        if (!raw || !raw.id) continue;
        if (
          latestStore.activeTrip?.id === raw.id ||
          latestStore.pendingBid?.ride.id === raw.id
        ) {
          continue;
        }

        const formattedRide = formatIncomingRidePayload(raw, latestStore.currentLocation);
        if (!formattedRide) continue;

        const incomingFare = Number(formattedRide.offerFareLak || formattedRide.finalFareLak || 0);
        const dismissedFare = latestStore.dismissedRides[formattedRide.id];
        if (dismissedFare !== undefined && incomingFare <= dismissedFare) {
          continue;
        }

        const existing = latestStore.incomingRequests.find((r) => r.id === formattedRide.id);
        const existingFare = Number(existing?.offerFareLak || existing?.finalFareLak || 0);
        const isNewOrBoosted = !existing || incomingFare > existingFare;

        latestStore.addIncomingRequest(formattedRide);

        if (isNewOrBoosted) {
          if (AppState.currentState !== 'active') {
            notifyIncomingRideInBackground(formattedRide).catch(() => {});
          }
          try {
            Vibration.vibrate([0, 450, 150, 450]);
          } catch {}
          playRideRequestSound().catch(() => {});
        }

        api
          .post(`/rides/${formattedRide.id}/view`, {
            driverId: latestStore.driverProfile?.id,
          })
          .catch(() => {});
      }
    } catch {
      // Best-effort sync; polling/WebSocket retries automatically
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}
