const { getDefaultConfig } = require('expo/metro-config');
const { withNativewind } = require('nativewind/metro');
const { exec } = require('child_process');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Automatically maintain adb reverse tunnels for Android emulators/devices across laptop sleep/wake
let lastAdbSync = 0;
const syncAdb = () => {
  const now = Date.now();
  if (now - lastAdbSync < 3000) return;
  lastAdbSync = now;
  exec(
    'adb reverse tcp:8082 tcp:8082 2>/dev/null && adb reverse tcp:8080 tcp:8080 2>/dev/null && adb reverse tcp:8081 tcp:8082 2>/dev/null',
    () => {}
  );
};

syncAdb();
const timer = setInterval(syncAdb, 5000);
if (timer.unref) timer.unref();

module.exports = withNativewind(config, { input: './global.css' });
