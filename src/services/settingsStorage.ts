import * as SecureStore from 'expo-secure-store';
import { DriverAppSettings } from '../types';

const DRIVER_SETTINGS_KEY = 'mader_driver_settings_v1';

export const DEFAULT_DRIVER_SETTINGS: DriverAppSettings = {
  soundEnabled: true,
  vibrationEnabled: true,
  mapThemeMode: 'auto',
  preferredNavApp: 'google',
  distanceUnit: 'km',
  preferredLanguage: 'en',
};

/**
 * Loads persisted driver app preferences from Expo SecureStore,
 * merging safely over defaults if any field is missing or corrupted.
 */
export async function loadDriverSettings(): Promise<DriverAppSettings> {
  try {
    const raw = await SecureStore.getItemAsync(DRIVER_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_DRIVER_SETTINGS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_DRIVER_SETTINGS };
    }
    return {
      ...DEFAULT_DRIVER_SETTINGS,
      ...parsed,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_DRIVER_SETTINGS.soundEnabled,
      vibrationEnabled:
        typeof parsed.vibrationEnabled === 'boolean'
          ? parsed.vibrationEnabled
          : DEFAULT_DRIVER_SETTINGS.vibrationEnabled,
      mapThemeMode:
        parsed.mapThemeMode === 'light' || parsed.mapThemeMode === 'dark' || parsed.mapThemeMode === 'auto'
          ? parsed.mapThemeMode
          : DEFAULT_DRIVER_SETTINGS.mapThemeMode,
      preferredNavApp:
        parsed.preferredNavApp === 'google' || parsed.preferredNavApp === 'apple' || parsed.preferredNavApp === 'waze'
          ? parsed.preferredNavApp
          : DEFAULT_DRIVER_SETTINGS.preferredNavApp,
      distanceUnit:
        parsed.distanceUnit === 'mi' || parsed.distanceUnit === 'km'
          ? parsed.distanceUnit
          : DEFAULT_DRIVER_SETTINGS.distanceUnit,
      preferredLanguage:
        parsed.preferredLanguage === 'lo' || parsed.preferredLanguage === 'en'
          ? parsed.preferredLanguage
          : DEFAULT_DRIVER_SETTINGS.preferredLanguage,
    };
  } catch (err) {
    console.warn('[SettingsStorage] Failed to load settings, using defaults:', err);
    return { ...DEFAULT_DRIVER_SETTINGS };
  }
}

/**
 * Persists driver app preferences locally via Expo SecureStore.
 */
export async function saveDriverSettings(settings: DriverAppSettings): Promise<void> {
  try {
    await SecureStore.setItemAsync(DRIVER_SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.warn('[SettingsStorage] Failed to save settings:', err);
  }
}

/**
 * Resets locally persisted driver app preferences back to defaults.
 */
export async function clearDriverSettings(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(DRIVER_SETTINGS_KEY);
  } catch (err) {
    console.warn('[SettingsStorage] Failed to clear settings:', err);
  }
}
