import '../global.css';
import '../src/constants/typography';
import {
  Outfit_300Light,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
  Outfit_900Black,
  useFonts,
} from '@expo-google-fonts/outfit';
import { Stack, usePathname, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import '../src/services/backgroundDriverService';
import { DriverInAppNoticeHost } from '../src/components/driver/DriverInAppNoticeHost';
import { useDriverSocket } from '../src/hooks/useDriverSocket';
import { initDriverNotifications, registerDriverPushToken } from '../src/services/notificationService';
import { onAuthFailure } from '../src/services/api';
import { useDriverStore } from '../src/store/useDriverStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const [fontsLoaded, fontError] = useFonts({
    Outfit: Outfit_400Regular,
    'Outfit-Light': Outfit_300Light,
    'Outfit-Regular': Outfit_400Regular,
    'Outfit-Medium': Outfit_500Medium,
    'Outfit-SemiBold': Outfit_600SemiBold,
    'Outfit-Bold': Outfit_700Bold,
    'Outfit-ExtraBold': Outfit_800ExtraBold,
    'Outfit-Black': Outfit_900Black,
    Gevora: require('../assets/fonts/Gevora-Regular.ttf'),
    'Gevora-Regular': require('../assets/fonts/Gevora-Regular.ttf'),
  });
  const [sessionChecked, setSessionChecked] = useState(false);

  const driverProfile = useDriverStore((s) => s.driverProfile);
  const isAuthenticated = useDriverStore((s) => s.isAuthenticated);
  const initDriverSession = useDriverStore((s) => s.initDriverSession);
  const handleAuthFailure = useDriverStore((s) => s.handleAuthFailure);

  useEffect(() => {
    const unsub = onAuthFailure(() => {
      handleAuthFailure();
      if (!__DEV__) {
        router.replace('/login');
      }
    });
    initDriverNotifications()
      .then((granted) => {
        if (granted) registerDriverPushToken().catch(() => {});
      })
      .catch(() => {});

    (async () => {
      try {
        await initDriverSession();
      } catch (err) {
        console.warn('[RootLayout] Session initialization warning:', err);
      } finally {
        setSessionChecked(true);
      }
    })();

    // Safety timeout ensures splash screen never blocks boot if font/session resolves slowly.
    const fallbackTimer = setTimeout(() => {
      setSessionChecked(true);
      SplashScreen.hideAsync().catch(() => {});
    }, 2500);

    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, [initDriverSession, handleAuthFailure, router]);

  useEffect(() => {
    if ((fontsLoaded || fontError) && sessionChecked) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, sessionChecked]);

  useEffect(() => {
    if (!sessionChecked || (!fontsLoaded && !fontError)) return;
    if (!isAuthenticated && pathname !== '/login') {
      router.replace('/login');
    } else if (isAuthenticated && pathname === '/login') {
      router.replace('/');
    }
  }, [sessionChecked, fontsLoaded, fontError, isAuthenticated, pathname, router]);

  // Root-level WebSocket subscription using authenticated driver profile identity
  useDriverSocket(isAuthenticated ? driverProfile.id : undefined);

  if (!sessionChecked || (!fontsLoaded && !fontError)) {
    return <View style={{ flex: 1, backgroundColor: '#0c192c' }} />;
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen
          name="trip"
          options={{
            gestureEnabled: false,
            fullScreenGestureEnabled: false,
          }}
        />
        <Stack.Screen name="activity" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="opportunities" />
        <Stack.Screen name="earnings" />
        <Stack.Screen name="commission" />
        <Stack.Screen name="performance" />
        <Stack.Screen name="notices" />
        <Stack.Screen name="help" />
        <Stack.Screen name="refer" />
      </Stack>
      <DriverInAppNoticeHost />
    </View>
  );
}
