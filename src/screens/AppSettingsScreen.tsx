import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenHeader, useScreenPalette } from '../components/driver/ScreenHeader';
import { playRideRequestSound, stopRideRequestSound } from '../services/soundService';
import { useDriverStore } from '../store/useDriverStore';
import { DistanceUnit, MapThemeMode } from '../types';

const THEME_OPTIONS: { key: MapThemeMode; label: string }[] = [
  { key: 'auto', label: 'Auto (6AM/6PM)' },
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
];

const DISTANCE_OPTIONS: { key: DistanceUnit; label: string }[] = [
  { key: 'km', label: 'Kilometers (km)' },
  { key: 'mi', label: 'Miles (mi)' },
];

/**
 * Configures persisted driver app alerts, map appearance, external navigation, and units.
 */
export const AppSettingsScreen: React.FC = () => {
  const router = useRouter();
  const palette = useScreenPalette();
  const appSettings = useDriverStore((s) => s.appSettings);
  const updateAppSettings = useDriverStore((s) => s.updateAppSettings);
  const resetAppSettings = useDriverStore((s) => s.resetAppSettings);
  const logoutDriver = useDriverStore((s) => s.logoutDriver);

  const handleTestSound = () => {
    playRideRequestSound({ forceTest: true }).catch(() => {});
    setTimeout(() => {
      stopRideRequestSound();
    }, 2200);
  };

  const handleReset = () => {
    Alert.alert(
      'Reset App Preferences',
      'Restore sound, map appearance, and unit settings to defaults?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          onPress: () => {
            resetAppSettings().catch(() => {});
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out of your driver account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await logoutDriver();
          if (!__DEV__) {
            router.replace('/login');
          } else {
            router.replace('/');
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader title="App Settings" subtitle="Alerts, map display & units" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Ride Alerts */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="notifications" size={18} color={palette.icon} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Ride Request Alerts</Text>
          </View>

          <View style={[styles.switchRow, { borderBottomColor: palette.border }]}>
            <View style={styles.rowIconTitle}>
              <Ionicons name="volume-high" size={18} color={palette.icon} />
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, { color: palette.text }]}>Incoming Ride Sound</Text>
                <Text style={[styles.rowSub, { color: palette.subtext }]}>
                  Ringtone chime when new passenger offers arrive
                </Text>
              </View>
            </View>
            <Switch
              value={appSettings.soundEnabled}
              onValueChange={(val) => updateAppSettings({ soundEnabled: val })}
              trackColor={{ true: palette.isDark ? '#FFFFFF' : palette.accent, false: palette.surfaceMuted }}
              thumbColor={appSettings.soundEnabled && palette.isDark ? '#121212' : '#FFFFFF'}
            />
          </View>

          <View style={[styles.switchRow, { borderBottomColor: palette.border }]}>
            <View style={styles.rowIconTitle}>
              <Ionicons name="phone-portrait" size={18} color={palette.icon} />
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, { color: palette.text }]}>Haptic Vibration</Text>
                <Text style={[styles.rowSub, { color: palette.subtext }]}>
                  Vibrate on incoming rides and rider chat messages
                </Text>
              </View>
            </View>
            <Switch
              value={appSettings.vibrationEnabled}
              onValueChange={(val) => updateAppSettings({ vibrationEnabled: val })}
              trackColor={{ true: palette.isDark ? '#FFFFFF' : palette.accent, false: palette.surfaceMuted }}
              thumbColor={appSettings.vibrationEnabled && palette.isDark ? '#121212' : '#FFFFFF'}
            />
          </View>

          <TouchableOpacity
            onPress={handleTestSound}
            style={[styles.secondaryAction, { backgroundColor: palette.cardMuted }]}
            activeOpacity={0.8}
          >
            <Ionicons name="volume-high" size={16} color={palette.icon} />
            <Text style={[styles.secondaryActionText, { color: palette.text }]}>
              Preview Alert Sound & Vibration
            </Text>
          </TouchableOpacity>
        </View>

        {/* Map Theme */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name={palette.isDark ? 'moon' : 'sunny'} size={18} color={palette.icon} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Map Appearance</Text>
          </View>
          <Text style={[styles.helperText, { color: palette.subtext }]}>
            Overrides day/night map styling on Home and Active Trip screens.
          </Text>
          <View style={styles.chipRow}>
            {THEME_OPTIONS.map((opt) => {
              const active = appSettings.mapThemeMode === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => updateAppSettings({ mapThemeMode: opt.key })}
                  style={[
                    styles.choiceChip,
                    {
                      backgroundColor: active ? palette.surfaceMuted : palette.card,
                      borderColor: active ? palette.borderStrong : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.choiceChipText,
                      { color: active ? palette.text : palette.subtext },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Distance Units */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <View style={styles.sectionHeader}>
            <Ionicons name="resize" size={18} color={palette.icon} />
            <Text style={[styles.sectionTitle, { color: palette.text }]}>Distance Units</Text>
          </View>
          <Text style={[styles.helperText, { color: palette.subtext }]}>
            Used for trip distances in activity history and active ride summaries.
          </Text>
          <View style={styles.chipRow}>
            {DISTANCE_OPTIONS.map((opt) => {
              const active = appSettings.distanceUnit === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  onPress={() => updateAppSettings({ distanceUnit: opt.key })}
                  style={[
                    styles.choiceChip,
                    {
                      backgroundColor: active ? palette.surfaceMuted : palette.card,
                      borderColor: active ? palette.borderStrong : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.choiceChipText,
                      { color: active ? palette.text : palette.subtext },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Account Actions */}
        <View style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}>
          <TouchableOpacity
            onPress={() => router.push('/profile')}
            style={[styles.linkRow, { borderBottomColor: palette.border }]}
            activeOpacity={0.75}
          >
            <View style={styles.rowIconTitle}>
              <Ionicons name="person" size={18} color={palette.icon} />
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                Driver Profile, Vehicle & Language
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.iconMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleReset}
            style={[styles.linkRow, { borderBottomColor: palette.border }]}
            activeOpacity={0.75}
          >
            <View style={styles.rowIconTitle}>
              <Ionicons name="refresh-circle" size={18} color={palette.icon} />
              <Text style={[styles.rowTitle, { color: palette.text }]}>
                Reset Preferences to Defaults
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.iconMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleSignOut}
            style={[styles.linkRow, { borderBottomWidth: 0 }]}
            activeOpacity={0.75}
          >
            <View style={styles.rowIconTitle}>
              <Ionicons name="log-out" size={18} color={palette.icon} />
              <Text style={[styles.rowTitle, { color: palette.text }]}>Log Out</Text>
            </View>
          </TouchableOpacity>
        </View>

        <Text style={[styles.versionNote, { color: palette.subtext }]}>
          Ma Der Driver · Version 1.0.0 · Expo SDK 57
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { borderRadius: 18, padding: 16, borderWidth: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  helperText: { fontSize: 12, fontWeight: '500', marginBottom: 12 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  rowIconTitle: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  rowTextCol: { flex: 1 },
  rowTitle: { fontSize: 15, fontWeight: '700' },
  rowSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  secondaryAction: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryActionText: { fontSize: 13, fontWeight: '800' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  choiceChipText: { fontSize: 13, fontWeight: '700' },
  subHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  subHeaderLabel: { fontSize: 14, fontWeight: '700' },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  versionNote: { textAlign: 'center', fontSize: 12, fontWeight: '600', marginTop: 6 },
});
