import * as Location from 'expo-location';
import { Alert, Vibration } from 'react-native';
import { create } from 'zustand';
import {
  api,
  applyReferralCodeApi,
  claimDriverPromotionApi,
  clearAuth,
  createCommissionInvoiceApi,
  DEV_TEST_DRIVER_ID,
  DEV_TEST_DRIVER_PHONE,
  ensureDevDriverAuth,
  fetchCurrentUserProfile,
  fetchDriverCommissionApi,
  fetchDriverEarningsApi,
  fetchDriverPerformanceApi,
  fetchDriverQuestsApi,
  fetchDriverReferralsApi,
  fetchNotificationsApi,
  fetchPeakZonesApi,
  fetchRideHistoryApi,
  getAuthToken,
  getRefreshToken,
  rateRideApi,
  restoreSession,
  setTokens,
  submitCommissionReceiptApi,
  getRideMessages,
  updateDriverVehicleApi,
  updateUserProfileApi,
} from '../services/api';
import { initDriverNotifications, registerDriverPushToken } from '../services/notificationService';
import {
  clearDriverSettings,
  DEFAULT_DRIVER_SETTINGS,
  loadDriverSettings,
  saveDriverSettings,
} from '../services/settingsStorage';
import { setAlertPreferences, stopRideRequestSound } from '../services/soundService';
import { formatCommissionLockDetails } from '../utils/formatters';
import {
  CancellationNotice,
  ChatMessage,
  DriverAppSettings,
  DriverCommissionInvoice,
  DriverCommissionOverview,
  DriverEarningsSummary,
  DriverPerformanceStats,
  DriverProfile,
  DriverPromotion,
  DriverQuestsSummary,
  DriverReferralSummary,
  PeakZone,
  BroadcastNotification,
  Ride,
  RideHistoryItem,
  TripStage,
} from '../types';

function mergeUserProfileIntoDriverProfile(prev: DriverProfile, rawUser: any): DriverProfile {
  if (!rawUser || typeof rawUser !== 'object') return prev;
  const v = rawUser.vehicle;
  const prefLang =
    rawUser.preferredLanguage === 'lo' || rawUser.preferredLanguage === 'en'
      ? rawUser.preferredLanguage
      : prev.preferredLanguage;

  return {
    ...prev,
    id: rawUser.id || prev.id,
    name: rawUser.name || prev.name,
    phone: rawUser.phone || prev.phone,
    rating: typeof rawUser.rating === 'number' ? rawUser.rating : prev.rating,
    avatarUrl: rawUser.avatarUrl || rawUser.avatar_url || prev.avatarUrl,
    preferredLanguage: prefLang,
    vehicleId: v?.id || prev.vehicleId,
    vehicleModel: v?.model || prev.vehicleModel,
    vehiclePlate: v?.plateNumber || prev.vehiclePlate,
    vehicleType: v?.vehicleType || prev.vehicleType,
    vehicleCapacity: typeof v?.capacity === 'number' ? v.capacity : prev.vehicleCapacity,
  };
}

export function calculateBearing(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number
): number {
  const startLatRad = (startLat * Math.PI) / 180;
  const endLatRad = (endLat * Math.PI) / 180;
  const dLngRad = ((endLng - startLng) * Math.PI) / 180;

  const y = Math.sin(dLngRad) * Math.cos(endLatRad);
  const x =
    Math.cos(startLatRad) * Math.sin(endLatRad) -
    Math.sin(startLatRad) * Math.cos(endLatRad) * Math.cos(dLngRad);

  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = (lat2 - lat1) * 111000;
  const dLng = (lng2 - lng1) * 111000 * Math.cos((lat1 * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

interface DriverStoreState {
  isOnline: boolean;
  isAuthenticated: boolean;
  driverProfile: DriverProfile;
  currentLocation: { latitude: number; longitude: number } | null;
  currentHeading: number;
  locationSubscription: Location.LocationSubscription | null;

  dailyEarningsLak: number;
  showEarningsPrivacy: boolean;
  appSettings: DriverAppSettings;
  earningsSummary: DriverEarningsSummary | null;
  commissionOverview: DriverCommissionOverview | null;
  questsSummary: DriverQuestsSummary | null;
  performanceStats: DriverPerformanceStats | null;
  referralSummary: DriverReferralSummary | null;
  peakZones: PeakZone[];
  adminNotifications: BroadcastNotification[];
  unreadAdminNotificationCount: number;
  rideHistory: RideHistoryItem[];

  incomingRequests: Ride[];
  activeTrip: Ride | null;
  tripStage: TripStage;
  pendingBid: { ride: Ride; amountLak: number } | null;
  dismissedRides: Record<string, number>;
  cancellationNotice: CancellationNotice | null;
  messages: ChatMessage[];
  unreadMessagesCount: number;
  inAppBanner: DriverInAppBanner | null;
  lockModalNotice: DriverLockModalNotice | null;

  showInAppBanner: (
    notice: Omit<DriverInAppBanner, 'id' | 'createdAt'>,
    opts?: { force?: boolean }
  ) => void;
  dismissInAppBanner: () => void;
  showLockModal: (notice: DriverLockModalNotice, opts?: { force?: boolean }) => void;
  dismissLockModal: () => void;

  setMessages: (messages: ChatMessage[]) => void;
  addChatMessage: (msg: ChatMessage) => void;
  markMessagesAsRead: () => void;
  fetchRideMessages: (rideId: string) => Promise<void>;

  initDriverSession: () => Promise<void>;
  refreshDriverProfile: () => Promise<void>;
  verifyOtpAndLogin: (phone: string, otp: string) => Promise<boolean>;
  logoutDriver: () => Promise<void>;
  handleAuthFailure: () => void;
  loadAppSettings: () => Promise<void>;
  updateAppSettings: (partial: Partial<DriverAppSettings>) => Promise<void>;
  resetAppSettings: () => Promise<void>;
  updateProfileAndVehicle: (payload: {
    name: string;
    avatarUrl?: string;
    preferredLanguage: 'en' | 'lo';
    vehicleModel: string;
    vehiclePlate: string;
    vehicleType: 'taxi' | 'bike' | 'tuktuk' | 'vip';
    vehicleCapacity: number;
  }) => Promise<void>;
  toggleOnline: (onlineState?: boolean) => Promise<void>;
  toggleEarningsPrivacy: () => void;
  fetchDriverEarnings: () => Promise<void>;
  fetchDriverCommission: () => Promise<void>;
  createCommissionInvoice: (qrConfigId?: string) => Promise<DriverCommissionInvoice | null>;
  submitCommissionReceipt: (
    invoiceId: string,
    bankRef: string,
    imageBase64: string
  ) => Promise<{ invoice: DriverCommissionInvoice; autoMatched: boolean }>;
  fetchDriverQuests: () => Promise<void>;
  claimPromotion: (promoId: string) => Promise<DriverPromotion | null>;
  fetchRideHistory: (status?: string) => Promise<void>;
  fetchDriverPerformance: () => Promise<void>;
  fetchDriverReferrals: () => Promise<void>;
  applyReferralCode: (code: string) => Promise<string>;
  fetchPeakZones: () => Promise<void>;
  setPeakZones: (zones: PeakZone[]) => void;
  fetchAdminNotifications: () => Promise<void>;
  prependAdminNotification: (item: BroadcastNotification) => void;
  markAdminNotificationsRead: () => void;
  submitRideRating: (rideId: string, rating: number, comment?: string) => Promise<boolean>;
  fetchCurrentLocation: () => Promise<void>;
  updateHeading: (heading: number) => void;

  acceptDirectOffer: (rideId: string) => Promise<boolean>;
  submitBid: (rideId: string, amountLak: number) => Promise<boolean>;
  cancelBid: (rideId: string) => Promise<boolean>;
  setPendingBid: (pendingBid: { ride: Ride; amountLak: number } | null) => void;
  dismissRequest: (rideId: string, fare?: number) => void;
  updateTripStage: (stage: TripStage) => Promise<void>;

  addIncomingRequest: (ride: Ride) => void;
  removeIncomingRequest: (rideId: string) => void;
  setActiveTrip: (ride: Ride | null) => void;
  setTripStage: (stage: TripStage) => void;
  resetTrip: () => void;
  setCancellationNotice: (notice: CancellationNotice | null) => void;
  clearCancellationNotice: () => void;
  handleRideCancelled: (rideId?: string, reason?: string) => void;
}

export interface DriverInAppBanner {
  id: string;
  key: string;
  tone: 'info' | 'success' | 'warning' | 'danger' | 'promotion';
  title: string;
  body: string;
  actionLabel?: string;
  actionRoute?: string;
  createdAt: number;
}

export interface DriverLockModalNotice {
  key: string;
  kind: 'lock' | 'forced_offline';
  title: string;
  reason: string;
  remainingLak: number;
  actionHint?: string;
  primaryLabel: string;
  primaryRoute?: string;
}

const NOTICE_DEDUPE_WINDOW_MS = 10000;
const recentNoticeAt = new Map<string, number>();

function shouldEmitNoticeKey(key: string, force = false): boolean {
  const now = Date.now();
  if (!force) {
    const prev = recentNoticeAt.get(key);
    if (prev && now - prev < NOTICE_DEDUPE_WINDOW_MS) {
      return false;
    }
  }
  recentNoticeAt.set(key, now);
  if (recentNoticeAt.size > 60) {
    for (const [k, ts] of recentNoticeAt.entries()) {
      if (now - ts > NOTICE_DEDUPE_WINDOW_MS) recentNoticeAt.delete(k);
    }
  }
  return true;
}

function handleCommissionLockError(err: any, set: any, get: () => DriverStoreState): boolean {
  if (err?.response?.status !== 403 || err?.response?.data?.code !== 'COMMISSION_LOCKED') {
    return false;
  }
  const lockedAcct = err.response.data.account || get().commissionOverview?.account;
  set((state: DriverStoreState) => ({
    isOnline: false,
    incomingRequests: [],
    commissionOverview: lockedAcct
      ? {
          qrCodes: state.commissionOverview?.qrCodes || [],
          invoices: state.commissionOverview?.invoices || [],
          ledger: state.commissionOverview?.ledger || [],
          account: lockedAcct,
        }
      : state.commissionOverview,
  }));
  get().fetchDriverCommission().catch(() => {});

  const details = formatCommissionLockDetails(lockedAcct, err?.response?.data?.error);
  get().showLockModal(
    {
      key: `lock:${details.remainingLak}:${details.reason}`,
      kind: 'lock',
      title: details.title,
      reason: details.reason,
      remainingLak: details.remainingLak,
      actionHint: details.actionHint,
      primaryLabel: details.remainingLak > 0 ? 'Pay & Activate QR' : 'View Reason',
      primaryRoute: '/commission',
    },
    { force: true }
  );
  return true;
}

export const useDriverStore = create<DriverStoreState>((set, get) => ({
  isOnline: false,
  isAuthenticated: true,
  dailyEarningsLak: 0,
  showEarningsPrivacy: true,
  appSettings: DEFAULT_DRIVER_SETTINGS,
  earningsSummary: null,
  commissionOverview: null,
  questsSummary: null,
  performanceStats: null,
  referralSummary: null,
  peakZones: [],
  adminNotifications: [],
  unreadAdminNotificationCount: 0,
  rideHistory: [],
  currentLocation: {
    latitude: 17.9708,
    longitude: 102.6186,
  },
  currentHeading: 45,
  locationSubscription: null,

  driverProfile: {
    id: DEV_TEST_DRIVER_ID,
    name: 'Somchai Thammavong',
    phone: '+8562055588888',
    role: 'DRIVER',
    rating: 4.95,
    preferredLanguage: 'en',
    vehicleType: 'taxi',
    vehiclePlate: 'VTE 1234',
    vehicleModel: 'Toyota Vios (White)',
    vehicleCapacity: 4,
  },

  messages: [],
  unreadMessagesCount: 0,
  inAppBanner: null,
  lockModalNotice: null,

  showInAppBanner: (notice, opts) => {
    if (!shouldEmitNoticeKey(`banner:${notice.key}`, opts?.force)) return;
    set({
      inAppBanner: {
        ...notice,
        id: `${notice.key}:${Date.now()}`,
        createdAt: Date.now(),
      },
    });
  },

  dismissInAppBanner: () => set({ inAppBanner: null }),

  showLockModal: (notice, opts) => {
    if (!shouldEmitNoticeKey(`modal:${notice.key}`, opts?.force)) return;
    set({ lockModalNotice: notice });
  },

  dismissLockModal: () => set({ lockModalNotice: null }),
  incomingRequests: [],
  activeTrip: null,
  tripStage: 'SEARCHING',
  pendingBid: null,
  dismissedRides: {},
  cancellationNotice: null,

  setPendingBid: (pendingBid) => set({ pendingBid }),

  toggleEarningsPrivacy: () =>
    set((state) => ({ showEarningsPrivacy: !state.showEarningsPrivacy })),

  loadAppSettings: async () => {
    const loaded = await loadDriverSettings();
    setAlertPreferences({
      soundEnabled: loaded.soundEnabled,
      vibrationEnabled: loaded.vibrationEnabled,
    });
    set({ appSettings: loaded });
  },

  updateAppSettings: async (partial) => {
    const nextSettings: DriverAppSettings = {
      ...get().appSettings,
      ...partial,
    };
    setAlertPreferences({
      soundEnabled: nextSettings.soundEnabled,
      vibrationEnabled: nextSettings.vibrationEnabled,
    });
    set({ appSettings: nextSettings });
    await saveDriverSettings(nextSettings);
  },

  resetAppSettings: async () => {
    await clearDriverSettings();
    setAlertPreferences({
      soundEnabled: DEFAULT_DRIVER_SETTINGS.soundEnabled,
      vibrationEnabled: DEFAULT_DRIVER_SETTINGS.vibrationEnabled,
    });
    set({ appSettings: { ...DEFAULT_DRIVER_SETTINGS } });
  },

  refreshDriverProfile: async () => {
    try {
      const data = await fetchCurrentUserProfile();
      set((state) => ({
        driverProfile: mergeUserProfileIntoDriverProfile(state.driverProfile, data),
      }));
    } catch {
      // Offline or unauthenticated
    }
  },

  updateProfileAndVehicle: async (payload) => {
    const updatedUser = await updateUserProfileApi({
      name: payload.name.trim(),
      avatarUrl: payload.avatarUrl?.trim() || undefined,
      preferredLanguage: payload.preferredLanguage,
    });
    const updatedVehicle = await updateDriverVehicleApi({
      model: payload.vehicleModel.trim(),
      plateNumber: payload.vehiclePlate.trim(),
      vehicleType: payload.vehicleType,
      capacity: payload.vehicleCapacity,
    });

    set((state) => ({
      driverProfile: mergeUserProfileIntoDriverProfile(state.driverProfile, {
        ...updatedUser,
        vehicle: updatedVehicle,
      }),
    }));

    await get().updateAppSettings({ preferredLanguage: payload.preferredLanguage });
  },

  fetchDriverEarnings: async () => {
    try {
      const data = await fetchDriverEarningsApi();
      set((state) => ({
        dailyEarningsLak:
          typeof data?.todayEarningsLak === 'number'
            ? data.todayEarningsLak
            : state.dailyEarningsLak,
        earningsSummary: data,
        commissionOverview:
          data?.commissionAccount && state.commissionOverview
            ? { ...state.commissionOverview, account: data.commissionAccount }
            : state.commissionOverview,
      }));
    } catch {
      // Offline or unauthenticated; retain current cached value
    }
  },

  fetchDriverCommission: async () => {
    try {
      const data = await fetchDriverCommissionApi();
      set({ commissionOverview: data });
    } catch {
      // Offline or unauthenticated
    }
  },

  createCommissionInvoice: async (qrConfigId?: string) => {
    const res = await createCommissionInvoiceApi(qrConfigId);
    await get().fetchDriverCommission();
    return res?.invoice || null;
  },

  submitCommissionReceipt: async (invoiceId: string, bankRef: string, imageBase64: string) => {
    const res = await submitCommissionReceiptApi(invoiceId, bankRef, imageBase64);
    await Promise.allSettled([get().fetchDriverCommission(), get().fetchDriverEarnings()]);
    return res;
  },

  fetchDriverQuests: async () => {
    try {
      const data = await fetchDriverQuestsApi();
      set({ questsSummary: data });
    } catch {
      // Offline or unauthenticated
    }
  },

  claimPromotion: async (promoId: string) => {
    const res = await claimDriverPromotionApi(promoId);
    const claimed: DriverPromotion | null = res?.promotion || null;
    await Promise.allSettled([
      get().fetchDriverQuests(),
      get().fetchDriverEarnings(),
    ]);
    return claimed;
  },

  fetchRideHistory: async (status?: string) => {
    const data = await fetchRideHistoryApi(status, 40);
    set({ rideHistory: Array.isArray(data?.rides) ? data.rides : [] });
  },

  fetchDriverPerformance: async () => {
    const data = await fetchDriverPerformanceApi();
    set({ performanceStats: data });
  },

  fetchDriverReferrals: async () => {
    try {
      const data = await fetchDriverReferralsApi();
      set({ referralSummary: data });
    } catch {
      // Offline or unauthenticated
    }
  },

  applyReferralCode: async (code: string) => {
    const res = await applyReferralCodeApi(code);
    await get().fetchDriverReferrals();
    return res?.appliedCode || code.trim().toUpperCase();
  },

  submitRideRating: async (rideId: string, rating: number, comment = '') => {
    if (!rideId || rideId.startsWith('mock-')) return false;
    try {
      await rateRideApi(rideId, rating, comment);
      return true;
    } catch (err) {
      console.warn('[DriverStore] submitRideRating warning:', err);
      return false;
    }
  },

  updateHeading: (heading: number) => set({ currentHeading: heading }),

  verifyOtpAndLogin: async (phone: string, otp: string) => {
    try {
      const res = await api.post('/auth/otp/verify', {
        phone,
        code: otp,
        role: 'driver',
      });

      if (res.data?.accessToken && res.data?.refreshToken) {
        await setTokens(res.data.accessToken, res.data.refreshToken);

        const user = res.data.user;
        if (user) {
          set((state) => ({
            driverProfile: mergeUserProfileIntoDriverProfile(state.driverProfile, {
              ...user,
              phone: user.phone || phone,
            }),
          }));
        }
        set({ isAuthenticated: true });
        get().refreshDriverProfile().catch(() => {});
        get().fetchDriverEarnings().catch(() => {});
        get().fetchDriverCommission().catch(() => {});
        get().fetchDriverQuests().catch(() => {});
        return true;
      }
    } catch (e: any) {
      console.warn('[DriverStore] OTP verification failure:', e?.response?.data || e?.message);
    }
    return false;
  },

  logoutDriver: async () => {
    try {
      await api.post('/auth/logout', { refreshToken: getRefreshToken() });
    } catch {
      // best-effort — clear local state regardless
    }
    await clearAuth();
    get().handleAuthFailure();
    set({ activeTrip: null, tripStage: 'SEARCHING' });
  },

  handleAuthFailure: () => {
    const currentSub = get().locationSubscription;
    if (currentSub) {
      try {
        currentSub.remove();
      } catch {}
    }
    stopRideRequestSound();
    import('../services/backgroundDriverService')
      .then((m) => m.stopBackgroundDriverTracking())
      .catch(() => {});
    set({
      locationSubscription: null,
      isOnline: false,
      isAuthenticated: __DEV__,
      incomingRequests: [],
      inAppBanner: null,
      lockModalNotice: null,
    });
  },

  initDriverSession: async () => {
    await get().loadAppSettings();

    // 1. Try a real, previously-persisted session first.
    const hasStoredSession = await restoreSession();
    if (hasStoredSession) {
      try {
        const res = await api.get('/users/me'); // exercises the interceptor's refresh-on-401 path automatically if the stored access token is stale
        const role = String(res.data?.role || '').toLowerCase();
        if (role && role !== 'driver') {
          console.warn(`[DriverStore] Stored session has role '${role}', expected 'driver'. Resetting to driver account.`);
          await clearAuth();
        } else {
          set((state) => ({
            isAuthenticated: true,
            driverProfile: mergeUserProfileIntoDriverProfile(state.driverProfile, res.data),
          }));

          get().fetchDriverEarnings().catch(() => {});
          get().fetchDriverCommission().catch(() => {});
          get().fetchDriverQuests().catch(() => {});
          get().fetchPeakZones().catch(() => {});
          get().fetchAdminNotifications().catch(() => {});
          registerDriverPushToken().catch(() => {});
          return;
        }
      } catch (err: any) {
        // Interceptor already cleared tokens on a hard failure; fall through.
        console.warn('[DriverStore] Stored session restore failed:', err?.message);
      }
    }

    // 2. In DEV builds only, initialize the test driver session automatically;
    //    in production builds, require real OTP login when no session exists.
    if (__DEV__) {
      try {
        const ok = await get().verifyOtpAndLogin(DEV_TEST_DRIVER_PHONE, '123456');
        if (ok) {
          console.log('[DriverStore] Dev test driver session initialized.');
          get().refreshDriverProfile().catch(() => {});
          get().fetchDriverEarnings().catch(() => {});
          get().fetchDriverCommission().catch(() => {});
          get().fetchDriverQuests().catch(() => {});
          get().fetchPeakZones().catch(() => {});
          get().fetchAdminNotifications().catch(() => {});
          registerDriverPushToken().catch(() => {});
          return;
        }
      } catch (err: any) {
        console.warn('[DriverStore] Dev auto-auth fallback:', err?.message);
      }
      set({ isAuthenticated: true });
      return;
    }

    set({ isAuthenticated: false });
  },

  fetchCurrentLocation: async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      set({
        currentLocation: {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        },
        currentHeading:
          loc.coords.heading && loc.coords.heading >= 0
            ? loc.coords.heading
            : get().currentHeading,
      });

      // Update location on backend
      if (get().isOnline && get().isAuthenticated) {
        api.post('/drivers/location', {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          heading: loc.coords.heading || 0,
        }).catch(() => {});
      }
    } catch (err: any) {
      console.warn('[DriverStore] GPS fetch warning:', err?.message);
    }
  },

  dismissRequest: (rideId: string, fare?: number) => {
    const driverId = get().driverProfile?.id || DEV_TEST_DRIVER_ID;
    const currentRequest = get().incomingRequests.find((r) => r.id === rideId);
    const dismissedFare = fare || currentRequest?.offerFareLak || currentRequest?.finalFareLak || 0;

    api.delete(`/rides/${rideId}/view`, {
      params: { driverId },
      data: { driverId, fare: dismissedFare },
    }).catch(() => {});
    api.post(`/rides/${rideId}/dismiss`, { driverId, fare: dismissedFare }).catch(() => {});

    const remainingRequests = get().incomingRequests.filter((r) => r.id !== rideId);
    if (remainingRequests.length === 0) {
      stopRideRequestSound();
    }

    set((state) => ({
      incomingRequests: remainingRequests,
      dismissedRides: {
        ...state.dismissedRides,
        [rideId]: Math.max(state.dismissedRides[rideId] || 0, dismissedFare),
      },
    }));
  },

  acceptDirectOffer: async (rideId: string) => {
    const { incomingRequests } = get();
    const target = incomingRequests.find((r) => r.id === rideId) || incomingRequests[0];

    try {
      await api.post(`/rides/${rideId}/status`, {
        status: 'ACCEPTED',
        driverId: get().driverProfile.id,
      });
    } catch (err: any) {
      console.warn('[DriverStore] Accept ride status error:', err?.message);
      if (handleCommissionLockError(err, set, get)) {
        return false;
      }
      if (err?.response?.status === 409 || err?.response?.status === 400 || err?.response?.status === 404) {
        set({
          incomingRequests: get().incomingRequests.filter((r) => r.id !== rideId),
        });
        stopRideRequestSound();
        return false;
      }
      throw err;
    }

    stopRideRequestSound();

    if (target) {
      const latest = get();
      set({
        activeTrip: latest.activeTrip?.id === target.id ? latest.activeTrip : { ...target, status: 'ACCEPTED' },
        tripStage: latest.activeTrip?.id === target.id && latest.tripStage !== 'SEARCHING' ? latest.tripStage : 'HEADING_TO_PICKUP',
        incomingRequests: latest.incomingRequests.filter((r) => r.id !== target.id),
      });
      return true;
    }

    return false;
  },

  toggleOnline: async (onlineState?: boolean) => {
    const targetState = onlineState !== undefined ? onlineState : !get().isOnline;
    const currentSub = get().locationSubscription;

    // Immediately teardown any existing watcher
    if (currentSub) {
      currentSub.remove();
      set({ locationSubscription: null });
    }

    if (!targetState) {
      set({ isOnline: false, incomingRequests: [] });
      stopRideRequestSound();
      try {
        Vibration.cancel();
      } catch {}
      import('../services/backgroundDriverService')
        .then((m) => m.stopBackgroundDriverTracking())
        .catch(() => {});
      api.post('/drivers/status', { isOnline: false }).catch((err) => {
        console.warn('[DriverStore] Offline status update error:', err?.message);
      });
      return;
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Location permission is required to go online.');
        set({ isOnline: false });
        return;
      }

      if (!getAuthToken() && __DEV__) {
        await ensureDevDriverAuth();
      }

      if (!getAuthToken() && !__DEV__) {
        Alert.alert('Sign In Required', 'Please sign in before going online.');
        set({ isOnline: false, isAuthenticated: false });
        return;
      }

      let curLoc = get().currentLocation;
      if (!curLoc && !__DEV__) {
        try {
          const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          curLoc = { latitude: fresh.coords.latitude, longitude: fresh.coords.longitude };
          set({ currentLocation: curLoc });
        } catch {}
      }

      if (!curLoc && !__DEV__) {
        get().showInAppBanner(
          {
            key: 'gps_unavailable',
            tone: 'warning',
            title: 'GPS Unavailable',
            body: 'Waiting for live GPS fix before going online.',
          },
          { force: true }
        );
        set({ isOnline: false });
        return;
      }

      // Verify backend accepts online status BEFORE showing driver as online in UI.
      try {
        await api.post('/drivers/status', {
          isOnline: true,
          latitude: curLoc?.latitude ?? 17.9708,
          longitude: curLoc?.longitude ?? 102.6186,
        });
      } catch (statusErr: any) {
        console.warn('[DriverStore] Online status update error:', statusErr?.message);
        const httpStatus = statusErr?.response?.status;
        if (handleCommissionLockError(statusErr, set, get)) {
          return;
        }
        if (httpStatus === 401 && !__DEV__) {
          set({ isOnline: false, isAuthenticated: false });
        } else {
          get().showInAppBanner(
            {
              key: 'dispatch_unreachable',
              tone: 'danger',
              title: 'Connection Error',
              body: 'Could not reach Ma Der dispatch server to go online. Check your network and try again.',
            },
            { force: true }
          );
          set({ isOnline: false });
        }
        return;
      }

      set({ isOnline: true });

      initDriverNotifications()
        .then((granted) => {
          if (granted) registerDriverPushToken().catch(() => {});
        })
        .catch(() => {});
      import('../services/backgroundDriverService')
        .then((m) => m.startBackgroundDriverTracking())
        .catch(() => {});
      import('../services/rideSyncService')
        .then((m) => m.syncPendingRides())
        .catch(() => {});

      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 3,
          timeInterval: 2000,
        },
        (loc) => {
          const prevLoc = get().currentLocation;
          const prevHeading = get().currentHeading;
          const newLat = loc.coords.latitude;
          const newLng = loc.coords.longitude;

          let newHeading = prevHeading;

          if (loc.coords.heading && loc.coords.heading >= 0) {
            newHeading = loc.coords.heading;
          } else if (prevLoc) {
            const dist = calculateDistanceMeters(prevLoc.latitude, prevLoc.longitude, newLat, newLng);
            if (dist >= 3) {
              newHeading = calculateBearing(prevLoc.latitude, prevLoc.longitude, newLat, newLng);
            }
          }

          const distMeters = prevLoc
            ? calculateDistanceMeters(prevLoc.latitude, prevLoc.longitude, newLat, newLng)
            : 9999;
          const headingDiff = Math.abs(newHeading - prevHeading);

          if (!prevLoc || distMeters >= 3 || headingDiff >= 3) {
            const updatedLoc = { latitude: newLat, longitude: newLng };
            set({
              currentLocation: updatedLoc,
              currentHeading: newHeading,
            });

            api.post('/drivers/location', { ...updatedLoc, heading: newHeading }).catch(() => {});
          }
        }
      );

      set({ locationSubscription: subscription });
    } catch (err: any) {
      console.error('[DriverStore] toggleOnline error:', err?.message);
      set({ isOnline: false });
    }
  },

  submitBid: async (rideId: string, amountLak: number) => {
    if (!amountLak || isNaN(amountLak) || amountLak <= 0) return false;

    try {
      const currentDriverId = get().driverProfile.id;
      await api.post(`/rides/${rideId}/bids`, {
        driverId: currentDriverId,
        driver_id: currentDriverId,
        amount_lak: amountLak,
        amountLak: amountLak,
      });
    } catch (e: any) {
      console.warn('[DriverStore] Bid submission error:', e?.message);
      if (handleCommissionLockError(e, set, get)) {
        return false;
      }
    }
    get().removeIncomingRequest(rideId);
    return true;
  },

  cancelBid: async (rideId: string) => {
    try {
      const currentDriverId = get().driverProfile?.id;
      await api.post(`/rides/${rideId}/bids/cancel`, {
        driverId: currentDriverId,
      });
      return true;
    } catch (e: any) {
      console.warn("[DriverStore] Bid cancellation error:", e?.message);
      return false;
    }
  },

  updateTripStage: async (stage: TripStage) => {
    const { activeTrip, dailyEarningsLak } = get();

    let backendStatus: string | null = null;
    switch (stage) {
      case 'ARRIVED':
      case 'DRIVER_ARRIVED':
        backendStatus = 'ARRIVED';
        break;
      case 'IN_TRANSIT':
        backendStatus = 'IN_PROGRESS';
        break;
      case 'COMPLETED':
        backendStatus = 'COMPLETED';
        break;
      default:
        break;
    }

    // 1. Optimistic UI update: instantly update local state so UI reacts immediately
    if (stage === 'COMPLETED') {
      const earned = Number(activeTrip?.finalFareLak || activeTrip?.offerFareLak || 45000);
      set({
        tripStage: 'COMPLETED',
        dailyEarningsLak: dailyEarningsLak + earned,
        activeTrip: activeTrip ? { ...activeTrip, status: 'COMPLETED' } : null,
      });
    } else {
      set({
        tripStage: stage,
        activeTrip: activeTrip ? { ...activeTrip, status: stage as any } : null,
      });
    }

    // 2. Notify backend in the background if activeTrip exists
    if (backendStatus && activeTrip && !activeTrip.id.startsWith('mock-')) {
      try {
        await api.post(`/rides/${activeTrip.id}/status`, {
          status: backendStatus,
          driverId: get().driverProfile.id,
        });
        if (stage === 'COMPLETED') {
          get().fetchDriverEarnings().catch(() => {});
          get().fetchDriverCommission().catch(() => {});
          get().fetchDriverQuests().catch(() => {});
        }
      } catch (err) {
        console.warn('[updateTripStage] Backend status sync warning:', err);
      }
    }
  },

  addIncomingRequest: (ride: Ride) => {
    set((state) => {
      // Offline drivers must NEVER receive or queue ride requests
      if (!state.isOnline) {
        return state;
      }

      const incomingFare = Number(ride.offerFareLak || ride.finalFareLak || 0);
      const dismissedFare = state.dismissedRides[ride.id];

      // If this ride was previously dismissed at this fare (or higher), DO NOT SHOW IT!
      if (dismissedFare !== undefined && incomingFare <= dismissedFare) {
        return state;
      }

      // If the rider raised the fare (incomingFare > dismissedFare), clear the dismissal!
      const updatedDismissedRides = { ...state.dismissedRides };
      if (dismissedFare !== undefined && incomingFare > dismissedFare) {
        delete updatedDismissedRides[ride.id];
      }

      const existingRide = state.incomingRequests.find((r) => r.id === ride.id);
      if (existingRide) {
        const existingFare = Number(existingRide.offerFareLak || existingRide.finalFareLak || 0);
        // If fare hasn't changed and status hasn't changed, do not trigger a re-render!
        if (existingFare === incomingFare && existingRide.status === ride.status) {
          return state;
        }

        return {
          dismissedRides: updatedDismissedRides,
          incomingRequests: state.incomingRequests.map((r) =>
            r.id === ride.id
              ? {
                  ...r,
                  ...ride,
                  offerFareLak: incomingFare,
                  finalFareLak: incomingFare,
                }
              : r
          ),
        };
      }
      return {
        dismissedRides: updatedDismissedRides,
        incomingRequests: [ride, ...state.incomingRequests],
      };
    });
  },

  removeIncomingRequest: (rideId: string) => {
    const remaining = get().incomingRequests.filter((r) => r.id !== rideId);
    if (remaining.length === 0) {
      stopRideRequestSound();
    }
    set({ incomingRequests: remaining });
  },

  setActiveTrip: (ride: Ride | null) => set({ activeTrip: ride }),
  setTripStage: (stage: TripStage) => set({ tripStage: stage }),
  setMessages: (messages) =>
    set({
      messages,
      unreadMessagesCount: messages.filter((m) => m.sender === 'rider' && m.status !== 'read').length,
    }),

  addChatMessage: (msg) =>
    set((state) => {
      const exists = state.messages.some((m) => m.id === msg.id);
      if (exists) {
        return {
          messages: state.messages.map((m) => (m.id === msg.id ? msg : m)),
        };
      }

      // Check if server echoes back an optimistic driver message
      const matchingOptimistic = state.messages.find(
        (m) =>
          m.sender === msg.sender &&
          m.text === msg.text &&
          m.id.startsWith('msg-driver-')
      );
      if (matchingOptimistic) {
        return {
          messages: state.messages.map((m) =>
            m.id === matchingOptimistic.id ? msg : m
          ),
        };
      }

      const isUnreadRiderMsg = msg.sender === 'rider' && msg.status !== 'read';
      return {
        messages: [...state.messages, msg],
        unreadMessagesCount: isUnreadRiderMsg
          ? state.unreadMessagesCount + 1
          : state.unreadMessagesCount,
      };
    }),

  fetchPeakZones: async () => {
    try {
      const data = await fetchPeakZonesApi();
      if (data && Array.isArray(data.zones)) {
        set({ peakZones: data.zones });
      }
    } catch (err: any) {
      console.warn('[DriverStore] fetchPeakZones error:', err?.message);
    }
  },

  setPeakZones: (zones: PeakZone[]) => set({ peakZones: zones }),

  fetchAdminNotifications: async () => {
    try {
      const data = await fetchNotificationsApi();
      if (data && Array.isArray(data.notifications)) {
        set({ adminNotifications: data.notifications });
      }
    } catch (err: any) {
      console.warn('[DriverStore] fetchAdminNotifications error:', err?.message);
    }
  },

  prependAdminNotification: (item: BroadcastNotification) =>
    set((state) => {
      const deduped = state.adminNotifications.filter((n) => n.id !== item.id);
      return {
        adminNotifications: [item, ...deduped].slice(0, 50),
        unreadAdminNotificationCount: state.unreadAdminNotificationCount + 1,
      };
    }),

  markAdminNotificationsRead: () => set({ unreadAdminNotificationCount: 0 }),

  markMessagesAsRead: () =>
    set((state) => ({
      unreadMessagesCount: 0,
      messages: state.messages.map((m) => ({ ...m, status: 'read' as const })),
    })),

  fetchRideMessages: async (rideId: string) => {
    if (!rideId) return;
    try {
      const res = await getRideMessages(rideId);
      if (res && Array.isArray(res.messages)) {
        const mapped: ChatMessage[] = res.messages.map((m: any) => ({
          id: m.id,
          rideId: m.rideId,
          sender: m.senderRole === 'driver' ? 'driver' : 'rider',
          senderRole: m.senderRole,
          senderId: m.senderId,
          text: m.text,
          status: m.status,
          createdAt: m.createdAt,
          timestamp: m.createdAt
            ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }));
        set({
          messages: mapped,
          unreadMessagesCount: mapped.filter((m) => m.sender === 'rider' && m.status !== 'read').length,
        });
      }
    } catch (e) {
      console.warn('[useDriverStore] fetchRideMessages error:', e);
    }
  },

  resetTrip: () => set({ activeTrip: null, tripStage: 'SEARCHING', messages: [], unreadMessagesCount: 0 }),

  setCancellationNotice: (notice: CancellationNotice | null) => set({ cancellationNotice: notice }),
  clearCancellationNotice: () => set({ cancellationNotice: null }),

  handleRideCancelled: (rideId?: string, reason?: string) => {
    const { activeTrip, pendingBid, removeIncomingRequest } = get();
    stopRideRequestSound();

    try {
      Vibration.vibrate([0, 350, 150, 350]);
    } catch {}

    const cleanReason = (typeof reason === 'string' && reason.trim())
      ? reason.trim()
      : 'Rider cancelled the ride';

    const normalizedRideId = rideId?.trim().toLowerCase();

    // 1. If this cancellation corresponds to our active trip
    const activeTripMatches =
      activeTrip &&
      (!normalizedRideId ||
        activeTrip.id.toLowerCase() === normalizedRideId ||
        activeTrip.id === rideId);

    if (activeTripMatches) {
      console.log(`[DriverStore] Active trip ${activeTrip.id} cancelled by rider. Reason: "${cleanReason}"`);
      set({
        activeTrip: null,
        tripStage: 'SEARCHING',
        cancellationNotice: {
          rideId: rideId || activeTrip.id,
          reason: cleanReason,
          riderName: activeTrip.riderName || 'Passenger',
          cancelledAt: Date.now(),
        },
      });
    }

    // 2. If this cancellation corresponds to our pending bid
    const pendingBidMatches =
      pendingBid &&
      (!normalizedRideId ||
        pendingBid.ride.id.toLowerCase() === normalizedRideId ||
        pendingBid.ride.id === rideId);

    if (pendingBidMatches) {
      console.log(`[DriverStore] Pending bid for ride ${pendingBid.ride.id} cancelled by rider. Reason: "${cleanReason}"`);
      set({
        pendingBid: null,
        cancellationNotice: {
          rideId: rideId || pendingBid.ride.id,
          reason: cleanReason,
          riderName: pendingBid.ride.riderName || 'Passenger',
          cancelledAt: Date.now(),
        },
      });
    }

    // 3. Clean up incoming requests
    if (rideId) {
      removeIncomingRequest(rideId);
    }
  },
}));