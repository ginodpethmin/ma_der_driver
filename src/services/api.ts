import axios from 'axios';
import { router } from 'expo-router';
import { API_BASE_URL } from '../config/network';
import * as tokenStorage from './tokenStorage';

export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export const resolveBackendAssetUrl = (path?: string | null): string => {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${BACKEND_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let authToken: string | null = null;
let refreshToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;
let devAuthPromise: Promise<boolean> | null = null;

// Dedicated Test Driver UUID seeded in Postgres (+8562055588888)
export const DEV_TEST_DRIVER_ID = '00214081-49fe-412d-8820-95d0b2e6d806';
export const DEV_TEST_DRIVER_PHONE = '+8562055588888';

const authTokenListeners = new Set<(token: string | null) => void>();

export const onAuthTokenChange = (cb: (token: string | null) => void): (() => void) => {
  authTokenListeners.add(cb);
  return () => authTokenListeners.delete(cb);
};

const authFailureListeners = new Set<() => void>();

/** Subscribe to be notified when a hard auth failure (refresh failed) logs the driver out. */
export const onAuthFailure = (cb: () => void): (() => void) => {
  authFailureListeners.add(cb);
  return () => authFailureListeners.delete(cb);
};

export const setTokens = async (accessToken: string, newRefreshToken: string): Promise<void> => {
  authToken = accessToken;
  refreshToken = newRefreshToken;
  api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
  await tokenStorage.saveTokens(accessToken, newRefreshToken);
  authTokenListeners.forEach((cb) => cb(accessToken));
};

export const clearAuth = async (): Promise<void> => {
  authToken = null;
  refreshToken = null;
  delete api.defaults.headers.common['Authorization'];
  await tokenStorage.clearTokens();
  authTokenListeners.forEach((cb) => cb(null));
};

export const getAuthToken = () => authToken;
export const getRefreshToken = () => refreshToken;

/** Reads any persisted session into memory. Call once at app boot. Returns true if a refresh token was found. */
export const restoreSession = async (): Promise<boolean> => {
  const [access, refresh] = await Promise.all([
    tokenStorage.getStoredAccessToken(),
    tokenStorage.getStoredRefreshToken(),
  ]);
  if (access) {
    authToken = access;
    api.defaults.headers.common['Authorization'] = `Bearer ${access}`;
  }
  if (refresh) refreshToken = refresh;
  return !!refresh;
};

export async function tryRefreshToken(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      if (!refreshToken) return false;
      // Plain axios.post (not the `api` instance) — avoids this call being
      // intercepted/retried itself and avoids sending a stale Authorization header.
      const res = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken },
        { headers: { 'Content-Type': 'application/json' } }
      );
      if (!res.data?.accessToken || !res.data?.refreshToken) return false;
      await setTokens(res.data.accessToken, res.data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function ensureDevDriverAuth(): Promise<boolean> {
  if (!__DEV__) return false;
  if (devAuthPromise) return devAuthPromise;
  devAuthPromise = (async () => {
    try {
      const res = await axios.post(
        `${API_BASE_URL}/auth/otp/verify`,
        {
          phone: DEV_TEST_DRIVER_PHONE,
          code: '123456',
          role: 'driver',
        },
        { headers: { 'Content-Type': 'application/json' }, timeout: 8000 }
      );
      if (res.data?.accessToken && res.data?.refreshToken) {
        await setTokens(res.data.accessToken, res.data.refreshToken);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      devAuthPromise = null;
    }
  })();
  return devAuthPromise;
}

// Interceptor: Injects active JWT Bearer header (auto-acquiring dev JWT if missing)
api.interceptors.request.use(
  async (config) => {
    const url = config.url || '';
    if (!authToken && __DEV__ && !url.includes('/auth/')) {
      await ensureDevDriverAuth();
    }
    if (authToken) {
      if (typeof (config.headers as any)?.set === 'function') {
        if (!(config.headers as any).get?.('Authorization')) {
          (config.headers as any).set('Authorization', `Bearer ${authToken}`);
        }
      } else if (!config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${authToken}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor: on 401, reuse already-rotated token if another call just refreshed it,
// otherwise attempt one silent refresh (or dev re-auth) and retry once.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const originalRequest = error.config;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/')
    ) {
      originalRequest._retry = true;

      const sentAuth =
        typeof originalRequest.headers?.get === 'function'
          ? originalRequest.headers.get('Authorization')
          : originalRequest.headers?.Authorization;

      if (authToken && sentAuth && sentAuth !== `Bearer ${authToken}`) {
        if (typeof originalRequest.headers?.set === 'function') {
          originalRequest.headers.set('Authorization', `Bearer ${authToken}`);
        } else {
          originalRequest.headers.Authorization = `Bearer ${authToken}`;
        }
        return api(originalRequest);
      }

      const refreshed = await tryRefreshToken();
      if (refreshed && authToken) {
        if (typeof originalRequest.headers?.set === 'function') {
          originalRequest.headers.set('Authorization', `Bearer ${authToken}`);
        } else {
          originalRequest.headers.Authorization = `Bearer ${authToken}`;
        }
        return api(originalRequest);
      }
      if (__DEV__) {
        const reauthed = await ensureDevDriverAuth();
        if (reauthed && authToken) {
          if (typeof originalRequest.headers?.set === 'function') {
            originalRequest.headers.set('Authorization', `Bearer ${authToken}`);
          } else {
            originalRequest.headers.Authorization = `Bearer ${authToken}`;
          }
          return api(originalRequest);
        }
      }
      await clearAuth();
      authFailureListeners.forEach((cb) => cb());
      return Promise.reject(error);
    }

    const message =
      error.response?.data?.error ||
      error.response?.data?.message ||
      error.message ||
      'Network error';

    if (status !== 401 && status !== 404) {
      console.warn(`[API ${status || 'Network Error'}] [${originalRequest?.baseURL || ''}${originalRequest?.url || ''}]:`, message);
    }
    return Promise.reject(error);
  }
);

export const getRideMessages = async (rideId: string) => {
  const res = await api.get('/rides/' + rideId + '/messages');
  return res.data;
};

export const sendRideMessage = async (
  rideId: string,
  text: string,
  senderRole = 'driver',
  senderId?: string
) => {
  const res = await api.post('/rides/' + rideId + '/messages', {
    text,
    senderRole,
    senderId,
  });
  return res.data;
};

export const markRideMessagesAsRead = async (rideId: string) => {
  const res = await api.put('/rides/' + rideId + '/messages/read');
  return res.data;
};

export const fetchCurrentUserProfile = async () => {
  const res = await api.get('/users/me');
  return res.data;
};

export const updateUserProfileApi = async (payload: {
  name?: string;
  avatarUrl?: string;
  preferredLanguage?: 'en' | 'lo';
}) => {
  const res = await api.put('/users/profile', payload);
  return res.data;
};

export const updateDriverVehicleApi = async (payload: {
  model: string;
  plateNumber: string;
  vehicleType: 'taxi' | 'bike' | 'tuktuk' | 'vip';
  capacity: number;
}) => {
  const res = await api.put('/drivers/vehicle', payload);
  return res.data;
};

export const fetchRideHistoryApi = async (status?: string, limit = 40) => {
  const params: Record<string, any> = { limit };
  if (status && status !== 'ALL') {
    params.status = status;
  }
  const res = await api.get('/rides/history', { params });
  return res.data;
};

export const fetchDriverEarningsApi = async () => {
  const res = await api.get('/drivers/earnings');
  return res.data;
};

export const fetchDriverQuestsApi = async () => {
  const res = await api.get('/drivers/quests');
  return res.data;
};

export const claimDriverPromotionApi = async (promoId: string) => {
  const res = await api.post(`/drivers/promotions/${promoId}/claim`, {});
  return res.data;
};

export const fetchDriverPerformanceApi = async () => {
  const res = await api.get('/drivers/performance');
  return res.data;
};

export const rateRideApi = async (rideId: string, rating: number, comment = '') => {
  const res = await api.post(`/rides/${rideId}/rate`, { rating, comment });
  return res.data;
};

export const fetchDriverReferralsApi = async () => {
  const res = await api.get('/drivers/referrals');
  return res.data;
};

export const applyReferralCodeApi = async (code: string) => {
  const res = await api.post('/drivers/referrals/apply', { code });
  return res.data;
};

export const fetchPeakZonesApi = async () => {
  const res = await api.get('/peak-zones');
  return res.data;
};

export const fetchNotificationsApi = async () => {
  const res = await api.get('/notifications');
  return res.data;
};

export const fetchDriverCommissionApi = async () => {
  const res = await api.get('/drivers/commission');
  return res.data;
};

export const createCommissionInvoiceApi = async (qrConfigId?: string) => {
  const res = await api.post('/drivers/commission/invoices', { qrConfigId: qrConfigId || '' });
  return res.data;
};

export const submitCommissionReceiptApi = async (
  invoiceId: string,
  bankRef: string,
  imageBase64: string
) => {
  const res = await api.post(`/drivers/commission/invoices/${invoiceId}/proof`, {
    bankRef,
    imageBase64,
  });
  return res.data;
};
