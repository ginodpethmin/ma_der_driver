#!/usr/bin/env node
/**
 * Detects the active local Wi-Fi/Hotspot IPv4 address and syncs .env for ma_der_driver.
 * Avoids writing REACT_NATIVE_PACKAGER_HOSTNAME so Expo CLI dynamically answers
 * Simulator (127.0.0.1), Android Emulator (10.0.2.2), and physical devices (LAN IP).
 */
const fs = require('fs');
const path = require('path');
const os = require('os');

function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  const preferredOrder = ['en0', 'en1', ...Object.keys(interfaces)];

  for (const name of preferredOrder) {
    const list = interfaces[name];
    if (!list) continue;
    for (const iface of list) {
      if (
        iface.family === 'IPv4' &&
        !iface.internal &&
        !iface.address.startsWith('169.254.')
      ) {
        return iface.address;
      }
    }
  }
  return null;
}

const currentIp = getLocalIpAddress();
const projectRoot = path.resolve(__dirname, '..');
const envPath = path.join(projectRoot, '.env');
const envLocalPath = path.join(projectRoot, '.env.local');

// Remove stale REACT_NATIVE_PACKAGER_HOSTNAME overrides if any exist
if (fs.existsSync(envLocalPath)) {
  const lines = fs
    .readFileSync(envLocalPath, 'utf8')
    .split('\n')
    .filter((line) => !line.startsWith('REACT_NATIVE_PACKAGER_HOSTNAME='));
  const cleaned = lines.join('\n').trim();
  if (cleaned) {
    fs.writeFileSync(envLocalPath, cleaned + '\n', 'utf8');
  } else {
    fs.unlinkSync(envLocalPath);
  }
}

if (!currentIp) {
  console.warn('[sync-ip] No active LAN IPv4 detected; keeping existing .env');
  process.exit(0);
}

if (fs.existsSync(envPath)) {
  let envContent = fs.readFileSync(envPath, 'utf8');
  const isRemote =
    envContent.includes('https://') ||
    envContent.includes('.trycloudflare.com') ||
    envContent.includes('.ngrok');

  if (!isRemote && envContent.includes('EXPO_PUBLIC_API_URL=')) {
    envContent = envContent.replace(
      /EXPO_PUBLIC_API_URL=.*/,
      `EXPO_PUBLIC_API_URL=http://${currentIp}:8080/api/v1`
    );
    envContent = envContent.replace(
      /EXPO_PUBLIC_WS_URL=.*/,
      `EXPO_PUBLIC_WS_URL=ws://${currentIp}:8080/ws`
    );
    fs.writeFileSync(envPath, envContent, 'utf8');
    const ipTxtPath = path.join(projectRoot, 'ios', 'MaDerDriver', 'ip.txt');
    try {
      fs.writeFileSync(ipTxtPath, currentIp, 'utf8');
    } catch (_) {}
    const driverAppDelegatePath = path.join(projectRoot, 'ios', 'MaDerDriver', 'AppDelegate.swift');
    try {
      if (fs.existsSync(driverAppDelegatePath)) {
        const appDel = fs.readFileSync(driverAppDelegatePath, 'utf8');
        const updatedAppDel = appDel.replace(/var host = "\d{1,3}(\.\d{1,3}){3}"/, `var host = "${currentIp}"`);
        if (updatedAppDel !== appDel) {
          fs.writeFileSync(driverAppDelegatePath, updatedAppDel, 'utf8');
        }
      }
    } catch (_) {}
    const driverNetworkPath = path.join(projectRoot, 'src', 'config', 'network.ts');
    try {
      if (fs.existsSync(driverNetworkPath)) {
        const netSrc = fs.readFileSync(driverNetworkPath, 'utf8');
        const updatedNet = netSrc.replace(
          /const defaultFallbackIp = '\d{1,3}(\.\d{1,3}){3}';/,
          `const defaultFallbackIp = '${currentIp}';`
        );
        if (updatedNet !== netSrc) {
          fs.writeFileSync(driverNetworkPath, updatedNet, 'utf8');
        }
      }
    } catch (_) {}
    console.log(`[sync-ip] Synced .env, ip.txt, network.ts, and AppDelegate.swift to ${currentIp}:8080`);
  }
}

