import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenHeader, useScreenPalette } from '../components/driver/ScreenHeader';
import { APP_FONTS } from '../constants/typography';
import { useDriverStore } from '../store/useDriverStore';

const FALLBACK_AVATAR_URL =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&h=150&auto=format&fit=crop&q=80';

function normalizeVehicleType(raw?: string): 'taxi' | 'bike' | 'tuktuk' | 'vip' {
  const clean = String(raw || '').toLowerCase().trim();
  if (clean === 'bike' || clean === 'motorcycle' || clean === 'moto') return 'bike';
  if (clean === 'tuktuk') return 'tuktuk';
  if (clean === 'vip' || clean === 'suv') return 'vip';
  return 'taxi';
}

/**
 * Cleanly arranged Profile & Vehicle Editor matching the main Profile Hub's Uber-inspired layout.
 */
export const ProfileSettingsScreen: React.FC = () => {
  const palette = useScreenPalette();
  const driverProfile = useDriverStore((s) => s.driverProfile);
  const appSettings = useDriverStore((s) => s.appSettings);
  const refreshDriverProfile = useDriverStore((s) => s.refreshDriverProfile);
  const updateProfileAndVehicle = useDriverStore((s) => s.updateProfileAndVehicle);

  const [name, setName] = useState(driverProfile.name || '');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'lo'>(
    driverProfile.preferredLanguage || appSettings.preferredLanguage || 'en'
  );
  const [vehicleModel, setVehicleModel] = useState(driverProfile.vehicleModel || '');
  const [vehiclePlate, setVehiclePlate] = useState(driverProfile.vehiclePlate || '');
  const [vehicleCapacity, setVehicleCapacity] = useState<number>(
    driverProfile.vehicleCapacity && driverProfile.vehicleCapacity > 0
      ? driverProfile.vehicleCapacity
      : 4
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    refreshDriverProfile().catch(() => {});
  }, [refreshDriverProfile]);

  useEffect(() => {
    setName(driverProfile.name || '');
    if (driverProfile.preferredLanguage) {
      setPreferredLanguage(driverProfile.preferredLanguage);
    }
    if (driverProfile.vehicleModel) setVehicleModel(driverProfile.vehicleModel);
    if (driverProfile.vehiclePlate) setVehiclePlate(driverProfile.vehiclePlate);
    if (driverProfile.vehicleCapacity) {
      setVehicleCapacity(driverProfile.vehicleCapacity);
    }
  }, [driverProfile]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Validation', 'Please enter your driver name.');
      return;
    }
    if (!vehicleModel.trim() || !vehiclePlate.trim()) {
      Alert.alert('Validation', 'Please enter both your vehicle model and license plate.');
      return;
    }

    setSaving(true);
    try {
      await updateProfileAndVehicle({
        name: name.trim(),
        avatarUrl: driverProfile.avatarUrl,
        preferredLanguage,
        vehicleModel: vehicleModel.trim(),
        vehiclePlate: vehiclePlate.trim().toUpperCase(),
        vehicleType: normalizeVehicleType(driverProfile.vehicleType),
        vehicleCapacity,
      });
      Alert.alert('Saved', 'Your profile and vehicle details have been updated.');
    } catch (err: any) {
      Alert.alert(
        'Save Failed',
        err?.response?.data?.error || 'Could not save changes. Please verify your connection.'
      );
    } finally {
      setSaving(false);
    }
  };

  const avatarUri = driverProfile.avatarUrl || FALLBACK_AVATAR_URL;
  const ratingLabel = Number(driverProfile.rating || 5.0).toFixed(2);
  const vehicleSummary =
    vehicleModel.trim() && vehiclePlate.trim()
      ? `${vehicleModel.trim()} · ${vehiclePlate.trim().toUpperCase()}`
      : vehicleModel.trim() || 'Add vehicle details';

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader title="Profile & Vehicle" subtitle="Public profile & vehicle setup" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Bordered Hero Card matching Main Profile Page */}
          <View
            style={[
              styles.heroCard,
              { backgroundColor: palette.card, borderColor: palette.borderStrong },
            ]}
          >
            <View style={styles.heroTopRow}>
              <Image
                source={{ uri: avatarUri }}
                resizeMode="cover"
                style={[styles.avatarImg, { borderColor: palette.borderStrong }]}
              />
              <View style={[styles.verifiedPill, { backgroundColor: palette.cardMuted }]}>
                <Ionicons name="shield-checkmark" size={14} color={palette.icon} />
                <Text style={[styles.verifiedPillText, { color: palette.text }]}>
                  Verified partner
                </Text>
              </View>
            </View>

            <Text style={[styles.driverName, { color: palette.text }]} numberOfLines={1}>
              {name.trim() || 'Driver'}
            </Text>

            <View style={styles.metaRow}>
              <Ionicons name="star" size={14} color={palette.icon} />
              <Text style={[styles.metaPrimary, { color: palette.text }]}>{ratingLabel}</Text>
              {driverProfile.phone ? (
                <Text style={[styles.metaSecondary, { color: palette.subtext }]} numberOfLines={1}>
                  · {driverProfile.phone}
                </Text>
              ) : null}
            </View>

            <Text style={[styles.vehicleMeta, { color: palette.subtext }]} numberOfLines={1}>
              {vehicleSummary}
            </Text>
          </View>

          {/* Personal Details Section */}
          <Text style={[styles.groupHeading, { color: palette.text }]}>Personal details</Text>
          <View style={[styles.sectionCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: palette.subtext }]}>Full name</Text>
              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <Ionicons name="person" size={17} color={palette.iconMuted} />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Enter driver full name"
                  placeholderTextColor={palette.placeholder}
                  style={[styles.inputField, { color: palette.text }]}
                />
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: palette.subtext }]}>Preferred language</Text>
              <View
                style={[
                  styles.segmentTrack,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                {(
                  [
                    { code: 'en', label: 'English' },
                    { code: 'lo', label: 'ພາສາລາວ (Lao)' },
                  ] as const
                ).map((lang) => {
                  const active = preferredLanguage === lang.code;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      onPress={() => setPreferredLanguage(lang.code)}
                      style={[
                        styles.segmentTab,
                        active && { backgroundColor: palette.primary },
                      ]}
                      activeOpacity={0.85}
                    >
                      <Ionicons
                        name="globe"
                        size={15}
                        color={active ? palette.iconOnPrimary : palette.iconMuted}
                      />
                      <Text
                        style={[
                          styles.segmentTabText,
                          { color: active ? palette.primaryText : palette.subtext },
                        ]}
                      >
                        {lang.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Vehicle Details Section */}
          <Text style={[styles.groupHeading, { color: palette.text }]}>Vehicle details</Text>
          <View style={[styles.sectionCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: palette.subtext }]}>
                Vehicle model & color
              </Text>
              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <Ionicons name="car" size={17} color={palette.iconMuted} />
                <TextInput
                  value={vehicleModel}
                  onChangeText={setVehicleModel}
                  placeholder="e.g. Toyota Vios (White)"
                  placeholderTextColor={palette.placeholder}
                  style={[styles.inputField, { color: palette.text }]}
                />
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: palette.subtext }]}>License plate</Text>
              <View
                style={[
                  styles.inputWrap,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <Ionicons name="document-text" size={17} color={palette.iconMuted} />
                <TextInput
                  value={vehiclePlate}
                  onChangeText={setVehiclePlate}
                  placeholder="e.g. VTE 1234"
                  placeholderTextColor={palette.placeholder}
                  autoCapitalize="characters"
                  style={[styles.inputField, { color: palette.text }]}
                />
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: palette.border }]} />

            <View style={styles.capacityRow}>
              <View style={styles.capacityTextCol}>
                <Text style={[styles.capacityTitle, { color: palette.text }]}>
                  Passenger capacity
                </Text>
                <Text style={[styles.capacitySub, { color: palette.subtext }]}>
                  Max riders excluding driver
                </Text>
              </View>
              <View style={styles.stepper}>
                <TouchableOpacity
                  onPress={() => setVehicleCapacity((c) => Math.max(1, c - 1))}
                  style={[
                    styles.stepBtn,
                    { backgroundColor: palette.cardMuted, borderColor: palette.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <Ionicons name="remove" size={18} color={palette.icon} />
                </TouchableOpacity>
                <Text style={[styles.stepValue, { color: palette.text }]}>{vehicleCapacity}</Text>
                <TouchableOpacity
                  onPress={() => setVehicleCapacity((c) => Math.min(8, c + 1))}
                  style={[
                    styles.stepBtn,
                    { backgroundColor: palette.cardMuted, borderColor: palette.border },
                  ]}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add" size={18} color={palette.icon} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={[
              styles.saveBtn,
              {
                backgroundColor: saving ? palette.surfaceMuted : palette.primary,
                opacity: saving ? 0.75 : 1,
              },
            ]}
            activeOpacity={0.88}
          >
            {saving ? (
              <ActivityIndicator color={palette.primaryText} />
            ) : (
              <Text style={[styles.saveBtnText, { color: palette.primaryText }]}>
                Save changes
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 44,
    gap: 14,
  },
  heroCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    gap: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  avatarImg: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  verifiedPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  driverName: {
    fontSize: 26,
    fontFamily: APP_FONTS.gevora,
    letterSpacing: -0.4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaPrimary: {
    fontSize: 14,
    fontWeight: '700',
  },
  metaSecondary: {
    fontSize: 13,
    fontWeight: '500',
  },
  vehicleMeta: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 2,
  },
  groupHeading: {
    fontSize: 19,
    fontWeight: '700',
    marginTop: 4,
    letterSpacing: -0.3,
  },
  sectionCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  inputField: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  divider: {
    height: 1,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentTabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  capacityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  capacityTextCol: {
    flex: 1,
    paddingRight: 12,
  },
  capacityTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  capacitySub: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontSize: 17,
    fontWeight: '800',
    minWidth: 20,
    textAlign: 'center',
  },
  saveBtn: {
    marginTop: 6,
    height: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
