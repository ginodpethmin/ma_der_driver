import { Vibration } from 'react-native';

let audioPlayerInstance: any = null;
let isAudioAvailable = false;
let createAudioPlayerFn: any = null;
let setAudioModeAsyncFn: any = null;
let soundAlertEnabled = true;
let vibrationAlertEnabled = true;

// Safe dynamic initialization of ExpoAudio
try {
  const expoAudio = require('expo-audio');
  createAudioPlayerFn = expoAudio.createAudioPlayer;
  setAudioModeAsyncFn = expoAudio.setAudioModeAsync;
  isAudioAvailable = typeof createAudioPlayerFn === 'function';
} catch (e: any) {
  console.log('[SoundService] Native ExpoAudio module not available in current binary:', e?.message);
}

/**
 * Updates local sound & vibration alert toggles from driver app settings.
 */
export function setAlertPreferences(prefs: {
  soundEnabled?: boolean;
  vibrationEnabled?: boolean;
}): void {
  if (typeof prefs.soundEnabled === 'boolean') {
    soundAlertEnabled = prefs.soundEnabled;
    if (!soundAlertEnabled) {
      stopRideRequestSound();
    }
  }
  if (typeof prefs.vibrationEnabled === 'boolean') {
    vibrationAlertEnabled = prefs.vibrationEnabled;
  }
}

export function getAlertPreferences(): { soundEnabled: boolean; vibrationEnabled: boolean } {
  return { soundEnabled: soundAlertEnabled, vibrationEnabled: vibrationAlertEnabled };
}

/**
 * Safely plays a vibration pulse when vibration alerts are enabled.
 */
export function triggerAlertVibration(pattern: number[] = [0, 450, 150, 450]): void {
  if (!vibrationAlertEnabled) return;
  try {
    Vibration.vibrate(pattern);
  } catch {}
}

/**
 * Safely plays the incoming ride request sound located at assets/sounds/ride_request.mp3.
 * Honors user's sound & vibration toggles from App Settings.
 */
export async function playRideRequestSound(options?: { forceTest?: boolean }): Promise<void> {
  const forceTest = options?.forceTest === true;

  if (forceTest || vibrationAlertEnabled) {
    try {
      Vibration.vibrate([0, 500, 200, 500, 200, 500]);
    } catch {}
  }

  if (!forceTest && !soundAlertEnabled) {
    return;
  }

  if (!isAudioAvailable || !createAudioPlayerFn) {
    console.warn('[SoundService] ExpoAudio native module is missing from the installed binary on this device. Rebuild the app (npx expo run:ios) to include native audio.');
    return;
  }

  try {
    // Ensure sound plays through speaker even if mute switch is toggled or app is in background
    if (typeof setAudioModeAsyncFn === 'function') {
      await setAudioModeAsyncFn({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'duckOthers',
      }).catch((e: any) => console.log('[SoundService] setAudioMode warning:', e?.message));
    }

    const soundAsset = require('../../assets/sounds/ride_request.mp3');

    if (!audioPlayerInstance) {
      audioPlayerInstance = createAudioPlayerFn(soundAsset);
      audioPlayerInstance.loop = true;
      audioPlayerInstance.volume = 1.0;
    }

    if (audioPlayerInstance) {
      if (typeof audioPlayerInstance.seekTo === 'function') {
        try {
          audioPlayerInstance.seekTo(0);
        } catch {}
      }
      if (typeof audioPlayerInstance.play === 'function') {
        audioPlayerInstance.play();
      }
      console.log('[SoundService] Audio playback initiated successfully');
    }
  } catch (err: any) {
    console.warn('[SoundService] playRideRequestSound error:', err?.message || err);
  }
}

/**
 * Safely pauses/stops the ride request alert sound.
 */
export function stopRideRequestSound(): void {
  try {
    if (audioPlayerInstance && typeof audioPlayerInstance.pause === 'function') {
      audioPlayerInstance.pause();
    }
  } catch (err: any) {
    console.warn('[SoundService] stopRideRequestSound error:', err?.message || err);
  }
}
