import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { WS_BASE_URL } from '../config/network';
import {
  api,
  getAuthToken,
  markRideMessagesAsRead,
  onAuthTokenChange,
  sendRideMessage,
  tryRefreshToken,
} from '../services/api';
import { notifyIncomingRideInBackground } from '../services/notificationService';
import { formatIncomingRidePayload, syncPendingRides } from '../services/rideSyncService';
import { useDriverStore } from '../store/useDriverStore';
import { ChatMessage, Ride } from '../types';
import { playRideRequestSound, stopRideRequestSound, triggerAlertVibration } from '../services/soundService';
import { formatCommissionLockDetails } from '../utils/formatters';

function decodeJwtPayload(token: string): any {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4 !== 0) base64 += '=';

    let decodedStr = '';
    if (typeof atob === 'function') {
      decodedStr = atob(base64);
    } else {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
      let str = base64.replace(/=+$/, '');
      let output = '';
      for (let bc = 0, bs = 0, buffer: number, idx = 0; (buffer = str.charCodeAt(idx++)); ) {
        const charIdx = chars.indexOf(String.fromCharCode(buffer));
        if (~charIdx) {
          bs = bc % 4 ? bs * 64 + charIdx : charIdx;
          if (bc++ % 4) output += String.fromCharCode(255 & (bs >> ((-2 * bc) & 6)));
        }
      }
      decodedStr = output;
    }
    return JSON.parse(decodedStr);
  } catch {
    return null;
  }
}

function isTokenExpired(token: string | null): boolean {
  if (!token) return true;
  const payload = decodeJwtPayload(token);
  if (!payload || !payload.exp) return true;
  const now = Math.floor(Date.now() / 1000);
  return payload.exp <= now + 30; // 30s buffer before actual expiration
}

let globalDriverWs: WebSocket | null = null;

export async function sendDriverChatMessage(rideId: string, text: string): Promise<boolean> {
  if (!rideId || !text.trim()) return false;
  const cleanText = text.trim();
  const driverId = useDriverStore.getState().driverProfile?.id || '';

  // 1. Optimistic UI update: instantly show message in driver chat
  const tempMsgId = `msg-driver-${Date.now()}`;
  const now = new Date();
  useDriverStore.getState().addChatMessage({
    id: tempMsgId,
    rideId,
    sender: 'driver',
    senderRole: 'driver',
    senderId: driverId,
    text: cleanText,
    status: 'sent',
    createdAt: now.toISOString(),
    timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });

  // 2. Deliver via WebSocket if active
  let wsSent = false;
  if (globalDriverWs && globalDriverWs.readyState === WebSocket.OPEN) {
    try {
      globalDriverWs.send(
        JSON.stringify({
          type: 'SEND_CHAT_MESSAGE',
          payload: {
            rideId,
            text: cleanText,
            senderRole: 'driver',
            senderId: driverId,
          },
        })
      );
      wsSent = true;
    } catch (err: any) {
      console.warn('[useDriverSocket] WS send error:', err?.message);
    }
  }

  // 3. Ensure database persistence and delivery via REST API
  try {
    const saved = await sendRideMessage(rideId, cleanText, 'driver', driverId);
    if (saved && saved.id) {
      useDriverStore.getState().addChatMessage({
        id: saved.id,
        rideId: saved.rideId || rideId,
        sender: 'driver',
        senderRole: 'driver',
        senderId: saved.senderId || driverId,
        text: saved.text || cleanText,
        status: saved.status || 'sent',
        createdAt: saved.createdAt || now.toISOString(),
        timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
      return true;
    }
  } catch (err: any) {
    console.warn('[useDriverSocket] HTTP sendRideMessage error:', err?.message);
  }

  return wsSent;
}

export async function markDriverChatRead(rideId: string): Promise<void> {
  if (!rideId) return;
  if (globalDriverWs && globalDriverWs.readyState === WebSocket.OPEN) {
    try {
      globalDriverWs.send(
        JSON.stringify({
          type: 'CHAT_READ_RECEIPT',
          payload: { rideId },
        })
      );
    } catch {}
  }
  markRideMessagesAsRead(rideId).catch(() => {});
  useDriverStore.getState().markMessagesAsRead();
}

export const useDriverSocket = (driverId?: string) => {
  const router = useRouter();
  const pathname = usePathname();
  const routerRef = useRef(router);
  routerRef.current = router;
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const wsRef = useRef<WebSocket | null>(null);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const isHookMountedRef = useRef<boolean>(true);
  const isConnectingRef = useRef<boolean>(false);
  const lastPongAtRef = useRef<number>(Date.now());

  const isOnline = useDriverStore((s) => s.isOnline);
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  useEffect(() => {
    isHookMountedRef.current = true;

    if (!driverId) {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close(1000, 'No authenticated driver');
        wsRef.current = null;
        globalDriverWs = null;
      }
      return;
    }

    let effectCancelled = false;

    async function connect() {
      if (effectCancelled || !isHookMountedRef.current) return;
      if (isConnectingRef.current) return;

      // Guard against duplicate active connections
      if (
        wsRef.current &&
        (wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }

      isConnectingRef.current = true;

      try {
        let token = getAuthToken();
        if (!token || isTokenExpired(token)) {
          console.log('[WebSocket] Driver auth token is missing or expired, refreshing...');
          const refreshed = await tryRefreshToken();
          if (!refreshed) {
            console.log('[WebSocket] Refresh failed, reinitializing driver session...');
            await useDriverStore.getState().initDriverSession();
          }
          token = getAuthToken();
        }

        if (effectCancelled || !token || !isHookMountedRef.current) {
          isConnectingRef.current = false;
          return;
        }

        const params = new URLSearchParams();
        if (driverId) params.append('driverId', driverId);
        params.append('role', 'driver');
        params.append('online', isOnlineRef.current ? 'true' : 'false');
        params.append('token', token);

        const wsUrl = `${WS_BASE_URL}?${params.toString()}`;
        console.log('[WebSocket] Connecting driver socket to:', wsUrl);

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (effectCancelled) {
            try { ws.close(1000, 'Stale effect'); } catch {}
            isConnectingRef.current = false;
            return;
          }
          globalDriverWs = ws;
          lastPongAtRef.current = Date.now();
          console.log('[WebSocket] Driver socket connected successfully.');
          isConnectingRef.current = false;
          reconnectAttemptsRef.current = 0;
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
          }

          const storeNow = useDriverStore.getState();
          storeNow.fetchDriverCommission().catch(() => {});
          storeNow.fetchPeakZones().catch(() => {});
          storeNow.fetchAdminNotifications().catch(() => {});

          // Re-assert online status + GPS coordinates on backend only when driver is actually online.
          // Offline / locked drivers stay connected on WS for live Admin updates without entering dispatch.
          if (isOnlineRef.current) {
            const curLoc = storeNow.currentLocation;
            if (curLoc || __DEV__) {
              api
                .post('/drivers/status', {
                  isOnline: true,
                  latitude: curLoc?.latitude ?? 17.9708,
                  longitude: curLoc?.longitude ?? 102.6186,
                })
                .catch(() => {})
                .finally(() => {
                  syncPendingRides().catch(() => {});
                });
            } else {
              syncPendingRides().catch(() => {});
            }
          }

          // Heartbeat keep-alive every 25s with active zombie-socket liveness check
          if (pingIntervalRef.current) {
            clearInterval(pingIntervalRef.current);
          }
          pingIntervalRef.current = setInterval(() => {
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              if (Date.now() - lastPongAtRef.current > 50000) {
                console.warn('[WebSocket] No server PONG within 50s, forcing reconnect...');
                try {
                  wsRef.current.close(4000, 'Heartbeat timeout');
                } catch {}
                return;
              }
              try {
                wsRef.current.send(JSON.stringify({ type: 'PING' }));
              } catch (err: any) {
                console.warn('[WebSocket] Heartbeat ping send error:', err?.message);
              }
            }
          }, 25000);
        };

        ws.onmessage = (event: WebSocketMessageEvent) => {
          lastPongAtRef.current = Date.now();
          try {
            let rawData = event.data;

            if (typeof rawData !== 'string') {
              rawData = JSON.stringify(rawData);
            }

            // Resilient frame splitter: handles multiple concatenated JSON frames ({...}{...})
            const splitFrames = rawData
              .replace(/}\s*{/g, '}|||{')
              .split('|||');

            const store = useDriverStore.getState();

            for (const frameStr of splitFrames) {
              let data: any;
              try {
                data = JSON.parse(frameStr.trim());
                if (typeof data === 'string') {
                  data = JSON.parse(data);
                }
              } catch {
                continue;
              }

              if (!data) continue;

              const eventType = (
                data.type ||
                data.event ||
                data.action ||
                data.msg_type ||
                ''
              ).toUpperCase();

              // Handle keep-alive pong silently
              if (eventType === 'PONG') {
                continue;
              }

              let payload = data.payload || data.data || data.ride || data;
              if (typeof payload === 'string') {
                try {
                  payload = JSON.parse(payload);
                } catch {
                  // Keep string if not JSON
                }
              }

              switch (eventType) {
                case 'NEW_RIDE_REQUEST':
                case 'RIDE_REQUESTED':
                case 'RIDE_CREATED':
                case 'NEW_RIDE': {
                  // Critical guard: ignore completely if driver is offline
                  if (!isOnlineRef.current || !useDriverStore.getState().isOnline) {
                    console.log('[WebSocket] Driver is offline, ignoring incoming ride request:', payload?.id);
                    break;
                  }

                  const formattedRide = formatIncomingRidePayload(payload, store.currentLocation);
                  if (!formattedRide) {
                    console.warn('[WebSocket] Ignored ride with invalid payload/coordinates:', payload?.id);
                    break;
                  }

                  console.log('[WebSocket] Dispatching incoming ride request to driver UI:', formattedRide.id);

                  if (AppState.currentState !== 'active') {
                    notifyIncomingRideInBackground(formattedRide).catch(() => {});
                  }

                  // Play sound + vibration alert (honors App Settings toggles)
                  playRideRequestSound().catch(() => {});

                  store.addIncomingRequest(formattedRide);
                  const viewingDriverId = store.driverProfile?.id;
                  try {
                    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                      wsRef.current.send(
                        JSON.stringify({
                          type: "DRIVER_VIEWED_RIDE",
                          payload: { rideId: formattedRide.id, driverId: viewingDriverId },
                        })
                      );
                    }
                  } catch {}
                  api.post(`/rides/${formattedRide.id}/view`, { driverId: viewingDriverId }).catch(() => {});
                  break;
                }

                case 'RIDE_ACCEPTED':
                case 'BID_ACCEPTED':
                case 'STATUS_CHANGE': {
                  if (eventType === 'STATUS_CHANGE') {
                    if (payload?.status === 'CANCELLED') {
                      const cancelledId = payload?.rideId || payload?.ride_id || payload?.id;
                      const cancelReason = payload?.reason || payload?.cancel_reason || payload?.cancelReason || '';
                      console.log(`[WebSocket] STATUS_CHANGE (CANCELLED) received for ride: ${cancelledId}`);
                      store.handleRideCancelled(cancelledId, cancelReason);
                      break;
                    }
                    if (payload?.status !== 'ACCEPTED') {
                      const rideId = payload?.rideId || payload?.ride_id || payload?.id;
                      if (store.activeTrip && (!rideId || store.activeTrip.id === rideId)) {
                        const statusUpper = String(payload?.status || '').toUpperCase();
                        if (statusUpper === 'ARRIVED') {
                          console.log('[WebSocket] STATUS_CHANGE ARRIVED synced to store');
                          store.setTripStage('ARRIVED');
                          store.setActiveTrip({ ...store.activeTrip, status: 'ARRIVED' });
                        } else if (statusUpper === 'IN_PROGRESS' || statusUpper === 'IN_TRANSIT') {
                          console.log('[WebSocket] STATUS_CHANGE IN_PROGRESS synced to store');
                          store.setTripStage('IN_TRANSIT');
                          store.setActiveTrip({ ...store.activeTrip, status: 'IN_TRANSIT' });
                        } else if (statusUpper === 'COMPLETED') {
                          console.log('[WebSocket] STATUS_CHANGE COMPLETED synced to store');
                          store.setTripStage('COMPLETED');
                          store.setActiveTrip({ ...store.activeTrip, status: 'COMPLETED' });
                        }
                      }
                      break;
                    }
                  }
                  stopRideRequestSound();
                  const acceptedId = payload?.rideId || payload?.ride_id || payload?.id;
                  const acceptedDriverId = payload?.driverId || payload?.driver_id;
                  const currentDriverId = store.driverProfile?.id || '';

                  if (acceptedId) {
                    const isMe =
                      acceptedDriverId &&
                      currentDriverId &&
                      (acceptedDriverId.toLowerCase() === currentDriverId.toLowerCase() ||
                        acceptedDriverId === '00000000-0000-0000-0000-000000000001' ||
                        currentDriverId === '00000000-0000-0000-0000-000000000001');

                    if (isMe) {
                      // Guard against duplicate / delayed events when trip was already accepted or progressed
                      if (
                        store.activeTrip &&
                        store.activeTrip.id === acceptedId &&
                        store.tripStage !== 'SEARCHING'
                      ) {
                        console.log(`[WebSocket] Ignored duplicate RIDE_ACCEPTED for ride ${acceptedId} (stage: ${store.tripStage})`);
                        break;
                      }

                      console.log('[WebSocket] Ride accepted by this driver:', acceptedId);
                      const targetRide =
                        store.incomingRequests.find((r) => r.id === acceptedId) ||
                        store.activeTrip ||
                        (typeof payload === 'object' && payload.id ? (payload as Ride) : null);

                      if (targetRide) {
                        store.setActiveTrip({ ...targetRide, status: 'ACCEPTED' });
                        store.setTripStage('HEADING_TO_PICKUP');
                        store.removeIncomingRequest(acceptedId);
                        if (store.pendingBid?.ride?.id === acceptedId) {
                          store.setPendingBid(null);
                        }
                        if (pathnameRef.current !== '/trip') {
                          routerRef.current.navigate('/trip');
                        }
                      }
                    } else {
                      console.log('[WebSocket] Ride accepted by another driver:', acceptedId);
                      store.removeIncomingRequest(acceptedId);
                      if (store.pendingBid?.ride?.id === acceptedId) {
                        store.setPendingBid(null);
                      }
                    }
                  }
                  break;
                }

                case 'DRIVER_ARRIVED': {
                  const rideId = payload?.rideId || payload?.ride_id || payload?.id;
                  if (store.activeTrip && (!rideId || store.activeTrip.id === rideId)) {
                    console.log('[WebSocket] DRIVER_ARRIVED event synced to store');
                    store.setTripStage('ARRIVED');
                    store.setActiveTrip({ ...store.activeTrip, status: 'ARRIVED' });
                  }
                  break;
                }

                case 'BID_CANCELLED':
                case 'BID_DECLINED': {
                  stopRideRequestSound();
                  const cancelledRideId = payload?.rideId || payload?.ride_id;
                  const cancelledBidId = payload?.bidId || payload?.bid_id;
                  const cancelledDriverId = payload?.driverId || payload?.driver_id;
                  const currentDriverId = store.driverProfile?.id || '';

                  const matchesRide = store.pendingBid && (!cancelledRideId || store.pendingBid.ride.id === cancelledRideId);
                  const matchesDriver =
                    !cancelledDriverId ||
                    !currentDriverId ||
                    cancelledDriverId.toLowerCase() === currentDriverId.toLowerCase() ||
                    cancelledDriverId === '00000000-0000-0000-0000-000000000001' ||
                    currentDriverId === '00000000-0000-0000-0000-000000000001';

                  if (matchesRide && matchesDriver) {
                    console.log('[WebSocket] Driver bid was cancelled/declined by rider:', cancelledBidId || cancelledRideId);
                    store.setPendingBid(null);
                  }
                  break;
                }

                case 'NEW_CHAT_MESSAGE': {
                  if (payload) {
                    const chatMsg: ChatMessage = {
                      id: payload.id || `msg-${Date.now()}`,
                      rideId: payload.rideId || '',
                      sender: payload.senderRole === 'driver' ? 'driver' : 'rider',
                      senderRole: payload.senderRole,
                      senderId: payload.senderId,
                      text: payload.text || '',
                      status: (payload.status as any) || 'sent',
                      createdAt: payload.createdAt,
                      timestamp: payload.createdAt
                        ? new Date(payload.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    };
                    store.addChatMessage(chatMsg);
                    if (chatMsg.sender === 'rider') {
                      triggerAlertVibration([0, 150, 100, 150]);
                    }
                  }
                  break;
                }

                case 'CHAT_READ_RECEIPT': {
                  store.markMessagesAsRead();
                  break;
                }

                case 'QUEST_PROGRESS_UPDATED': {
                  store.fetchDriverQuests().catch(() => {});
                  break;
                }

                case 'PROMOTION_UNLOCKED': {
                  store.fetchDriverQuests().catch(() => {});
                  store.fetchDriverEarnings().catch(() => {});
                  triggerAlertVibration([0, 180, 90, 220]);
                  const firstTitle =
                    payload?.promotions?.[0]?.title ||
                    payload?.title ||
                    'New Quest Reward';
                  if (AppState.currentState === 'active') {
                    store.showInAppBanner({
                      key: `promo:${firstTitle}`,
                      tone: 'promotion',
                      title: 'Promotion Unlocked',
                      body: `You unlocked "${firstTitle}". Open Opportunities to claim or activate your reward.`,
                      actionLabel: 'Claim',
                      actionRoute: '/opportunities',
                    });
                  }
                  break;
                }

                case 'RIDE_CANCELLED':
                case 'RIDE_CANCELED': {
                  stopRideRequestSound();
                  const cancelledId = typeof payload === 'string'
                    ? payload
                    : (payload?.rideId || payload?.ride_id || payload?.id);
                  const cancelReason = typeof payload === 'object'
                    ? (payload?.reason || payload?.cancel_reason || payload?.cancelReason || '')
                    : '';

                  console.log(`[WebSocket] RIDE_CANCELLED received: id=${cancelledId}, reason="${cancelReason}"`);
                  store.handleRideCancelled(cancelledId, cancelReason);
                  break;
                }

                case 'PEAK_ZONES_UPDATED': {
                  if (Array.isArray(payload?.zones)) {
                    store.setPeakZones(payload.zones);
                  } else {
                    store.fetchPeakZones().catch(() => {});
                  }
                  break;
                }

                case 'ADMIN_NOTIFICATION': {
                  if (payload?.title) {
                    store.prependAdminNotification({
                      id: payload.id || `admin-${Date.now()}`,
                      audience: payload.audience || 'DRIVERS',
                      category: payload.category || 'ANNOUNCEMENT',
                      title: payload.title,
                      body: payload.body || '',
                      deepLinkRoute: payload.deepLinkRoute || '',
                      createdAt: payload.createdAt || new Date().toISOString(),
                    });
                    if (!payload?.suppressForegroundAlert && AppState.currentState === 'active') {
                      triggerAlertVibration([0, 160, 80, 160]);
                      const cat = String(payload.category || '').toUpperCase();
                      store.showInAppBanner({
                        key: `admin:${payload.id || payload.title}:${cat}`,
                        tone:
                          cat === 'COMMISSION_ALERT'
                            ? 'danger'
                            : cat === 'COMMISSION_WARNING'
                              ? 'warning'
                              : cat === 'COMMISSION_UNLOCKED'
                                ? 'success'
                                : 'info',
                        title: payload.title,
                        body: payload.body || '',
                        actionLabel: payload.deepLinkRoute ? 'Open' : undefined,
                        actionRoute: payload.deepLinkRoute || undefined,
                      });
                    }
                  }
                  break;
                }

                case 'DRIVER_FORCED_OFFLINE': {
                  stopRideRequestSound();
                  useDriverStore.setState({ isOnline: false, incomingRequests: [] });
                  store.showLockModal({
                    key: `forced_offline:${payload?.reason || 'default'}`,
                    kind: 'forced_offline',
                    title: 'Dispatch Status Updated',
                    reason: payload?.reason || 'An administrator switched your driver status to offline.',
                    remainingLak: 0,
                    primaryLabel: 'Got It',
                  });
                  break;
                }

                case 'DRIVER_ACCOUNT_LOCKED': {
                  stopRideRequestSound();
                  const curAcct = store.commissionOverview?.account;
                  const patchedAcct = {
                    ...(curAcct || {}),
                    owedLak: typeof payload?.owedLak === 'number' ? payload.owedLak : curAcct?.owedLak ?? 0,
                    accountStatus: 'LOCKED_COMMISSION',
                    lockReason: payload?.reason || curAcct?.lockReason,
                  };
                  useDriverStore.setState((prev) => ({
                    isOnline: false,
                    incomingRequests: [],
                    commissionOverview: prev.commissionOverview
                      ? { ...prev.commissionOverview, account: patchedAcct as any }
                      : prev.commissionOverview,
                  }));
                  store.fetchDriverCommission().catch(() => {});
                  triggerAlertVibration([0, 300, 120, 300]);
                  const details = formatCommissionLockDetails(patchedAcct, payload?.reason);
                  store.showLockModal({
                    key: `lock:${details.remainingLak}:${details.reason}`,
                    kind: 'lock',
                    title: details.title,
                    reason: details.reason,
                    remainingLak: details.remainingLak,
                    actionHint: details.actionHint,
                    primaryLabel: details.remainingLak > 0 ? 'Pay & Activate QR' : 'View Reason',
                    primaryRoute: '/commission',
                  });
                  break;
                }

                case 'DRIVER_ACCOUNT_UNLOCKED': {
                  useDriverStore.setState((prev) => ({
                    commissionOverview: prev.commissionOverview
                      ? {
                          ...prev.commissionOverview,
                          account: {
                            ...prev.commissionOverview.account,
                            accountStatus: 'ACTIVE',
                            lockReason: '',
                          },
                        }
                      : prev.commissionOverview,
                  }));
                  store.dismissLockModal();
                  store.fetchDriverCommission().catch(() => {});
                  store.fetchDriverEarnings().catch(() => {});
                  triggerAlertVibration([0, 140, 80, 140]);
                  store.showInAppBanner({
                    key: `unlocked:${payload?.invoiceId || 'active'}`,
                    tone: 'success',
                    title: 'Commission Verified',
                    body: 'Your driver account is now unlocked and ready to go online.',
                    actionLabel: 'Wallet',
                    actionRoute: '/commission',
                  });
                  break;
                }

                case 'DRIVER_COMMISSION_UPDATED': {
                  store.fetchDriverCommission().catch(() => {});
                  store.fetchDriverEarnings().catch(() => {});
                  break;
                }

                default:
                  break;
              }
            }
          } catch (err: any) {
            console.error('[WebSocket] Failed to parse message frame:', err?.message);
          }
        };

        ws.onerror = (error) => {
          console.warn('[WebSocket] Connection error:', error);
        };

        ws.onclose = async (event) => {
          console.log(`[WebSocket] Closed (code: ${event.code}, reason: "${event.reason}")`);
          wsRef.current = null;
        globalDriverWs = null;
          isConnectingRef.current = false;

          if (pingIntervalRef.current) {
            clearInterval(pingIntervalRef.current);
            pingIntervalRef.current = null;
          }

          // Intentional local disconnects should not trigger reconnection
          if (
            event.reason === 'Hook unmounted' ||
            event.reason === 'No authenticated driver'
          ) {
            return;
          }

          if (isHookMountedRef.current && driverId) {
            // Proactively refresh auth session if socket dropped abnormally or token expired
            const currentToken = getAuthToken();
            if (
              !currentToken ||
              isTokenExpired(currentToken) ||
              event.code === 1005 ||
              event.code === 1006 ||
              event.code === 4001 ||
              event.code === 401
            ) {
              console.log('[WebSocket] Socket dropped abnormally or token expired. Refreshing auth token...');
              const refreshed = await tryRefreshToken();
              if (!refreshed) {
                await useDriverStore.getState().initDriverSession();
              }
            }

            const delay = Math.min(1000 * Math.pow(1.3, reconnectAttemptsRef.current), 3000);
            reconnectAttemptsRef.current += 1;
            console.log(`[WebSocket] Reconnecting in ${(delay / 1000).toFixed(1)}s...`);

            if (reconnectTimeoutRef.current) {
              clearTimeout(reconnectTimeoutRef.current);
            }
            reconnectTimeoutRef.current = setTimeout(() => {
              isConnectingRef.current = false;
              connect();
            }, delay);
          }
        };
      } catch (err: any) {
        isConnectingRef.current = false;
        console.error('[WebSocket] connect() unexpected error:', err?.message);
      }
    }

    connect();

    const unsubToken = onAuthTokenChange((newToken) => {
      if (newToken && !effectCancelled) {
        const closed =
          !wsRef.current ||
          wsRef.current.readyState === WebSocket.CLOSED ||
          wsRef.current.readyState === WebSocket.CLOSING;
        if (closed) {
          isConnectingRef.current = false;
          connect();
        }
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        const storeNow = useDriverStore.getState();
        storeNow.fetchDriverCommission().catch(() => {});
        storeNow.fetchPeakZones().catch(() => {});
        storeNow.fetchAdminNotifications().catch(() => {});

        if (isOnlineRef.current) {
          const curLoc = storeNow.currentLocation;
          if (curLoc || __DEV__) {
            api
              .post('/drivers/status', {
                isOnline: true,
                latitude: curLoc?.latitude ?? 17.9708,
                longitude: curLoc?.longitude ?? 102.6186,
              })
              .catch(() => {});
          }

          syncPendingRides().catch(() => {});
        }

        const isClosed =
          !wsRef.current ||
          wsRef.current.readyState === WebSocket.CLOSED ||
          wsRef.current.readyState === WebSocket.CLOSING;

        if (isClosed) {
          console.log('[WebSocket] App resumed: reviving closed socket connection...');
          isConnectingRef.current = false;
          reconnectAttemptsRef.current = 0;
          connect();
        } else if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          // Verify iOS did not leave a half-open zombie socket after backgrounding
          const staleMs = Date.now() - lastPongAtRef.current;
          if (staleMs > 30000) {
            console.log('[WebSocket] App resumed with stale socket; reconnecting...');
            try {
              wsRef.current.close(4000, 'Stale after background');
            } catch {}
            wsRef.current = null;
            globalDriverWs = null;
            isConnectingRef.current = false;
            reconnectAttemptsRef.current = 0;
            connect();
          } else {
            try {
              wsRef.current.send(JSON.stringify({ type: 'PING' }));
            } catch {
              wsRef.current = null;
              globalDriverWs = null;
              isConnectingRef.current = false;
              reconnectAttemptsRef.current = 0;
              connect();
            }
          }
        }
      }
    });

    return () => {
      effectCancelled = true;
      isHookMountedRef.current = false;
      isConnectingRef.current = false;
      unsubToken();
      appStateSub.remove();
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close(1000, 'Hook unmounted');
        wsRef.current = null;
        globalDriverWs = null;
      }
    };
  }, [driverId]);

  return { ws: wsRef.current, sendDriverChatMessage, markDriverChatRead };
};