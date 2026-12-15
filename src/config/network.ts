import Constants from 'expo-constants';
import { NativeModules, Platform } from 'react-native';

const isRemoteEnvUrl = (url?: string): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('wss://')) return true;
  return (
    trimmed.includes('.trycloudflare.com') ||
    trimmed.includes('.ngrok') ||
    trimmed.includes('.loca.lt')
  );
};

const extractHostFromUri = (uri?: unknown): string | null => {
  if (!uri || typeof uri !== 'string') return null;
  const trimmed = uri.trim();
  const decoded = trimmed.includes('%3A') ? decodeURIComponent(trimmed) : trimmed;

  const urlParamMatch = decoded.match(/[?&]url=https?:\/\/([^/:?#]+)/i);
  if (urlParamMatch?.[1]) {
    return urlParamMatch[1];
  }

  const cleaned = decoded.replace(/^[a-zA-Z0-9+.-]+:\/\//, '');
  const host = cleaned.split('/')[0]?.split('?')[0]?.split(':')[0];
  if (!host) return null;

  if (host === 'localhost' || host === '127.0.0.1') {
    return host;
  }

  const isIpOrDomain = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes('.');
  return isIpOrDomain ? host : null;
};

const extractMetroHostIp = (): string | null => {
  try {
    const sourceCode = NativeModules?.SourceCode;
    const scriptUrl = sourceCode?.getConstants?.()?.scriptURL ?? sourceCode?.scriptURL;
    const scriptHost = extractHostFromUri(scriptUrl);
    if (scriptHost) return scriptHost;
  } catch {}

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost ||
    (Constants as any).linkingUri ||
    (Constants as any).experienceUrl;

  return extractHostFromUri(hostUri);
};

const loopbackHost = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
const defaultFallbackIp = '172.20.10.3';

const isSimulatorOrEmulator = (): boolean => {
  if (Platform.OS === 'ios') {
    try {
      const sourceCode = NativeModules?.SourceCode;
      const scriptUrl = sourceCode?.getConstants?.()?.scriptURL ?? sourceCode?.scriptURL;
      if (typeof scriptUrl === 'string' && scriptUrl.includes('/CoreSimulator/')) {
        return true;
      }
    } catch {}

    const iosPlatform = Constants.platform?.ios?.platform;
    const iosModel = Constants.platform?.ios?.model;
    if (
      iosModel?.includes('Simulator') ||
      iosPlatform === 'arm64' ||
      iosPlatform === 'x86_64' ||
      iosPlatform === 'i386'
    ) {
      return true;
    }
    return false;
  }

  if (Platform.OS === 'android') {
    const pc = (Platform.constants ?? {}) as Record<string, unknown>;
    const fingerprint = String(pc.Fingerprint ?? '').toLowerCase();
    const model = String(pc.Model ?? '').toLowerCase();
    const hardware = String(pc.Hardware ?? '').toLowerCase();
    return (
      fingerprint.includes('generic') ||
      fingerprint.includes('emulator') ||
      model.includes('sdk_gphone') ||
      model.includes('emulator') ||
      hardware.includes('ranchu') ||
      hardware.includes('goldfish')
    );
  }

  return false;
};

/**
 * Resolves the reachable backend host without relying on `Constants.isDevice`
 * (which is undefined in Expo SDK 50+ and previously forced physical devices onto 127.0.0.1).
 */
const resolveLocalHost = (): string => {
  // 1. Standalone/Release builds in Simulator/Emulator have no Metro URL (file://.../main.jsbundle),
  //    so detect the simulator/emulator runtime first and always route to the host loopback.
  if (isSimulatorOrEmulator()) {
    return loopbackHost;
  }

  // 2. Live Metro bundle host reflects Simulator (127.0.0.1) or physical device (Mac's LAN IP).
  const metroHost = extractMetroHostIp();
  if (metroHost) {
    if (metroHost === 'localhost' || metroHost === '127.0.0.1') {
      return loopbackHost;
    }
    return metroHost;
  }

  // 3. Fallback to .env IP if available (e.g. standalone/release builds on physical devices)
  const envHost = extractHostFromUri(process.env.EXPO_PUBLIC_API_URL);
  if (envHost && envHost !== 'localhost' && envHost !== '127.0.0.1') {
    return envHost;
  }

  // 4. Last-resort fallback
  return defaultFallbackIp;
};

export const HOST_IP = resolveLocalHost();

const resolveApiBaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (isRemoteEnvUrl(envUrl) && envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  return `http://${HOST_IP}:8080/api/v1`;
};

const resolveWsBaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_WS_URL?.trim();
  if (isRemoteEnvUrl(envUrl) && envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  return `ws://${HOST_IP}:8080/ws`;
};

export const API_BASE_URL = resolveApiBaseUrl();
export const WS_BASE_URL = resolveWsBaseUrl();

console.log('[NetworkConfig] Resolved HOST_IP:', HOST_IP);
console.log('[NetworkConfig] API_BASE_URL:', API_BASE_URL);
console.log('[NetworkConfig] WS_BASE_URL:', WS_BASE_URL);
