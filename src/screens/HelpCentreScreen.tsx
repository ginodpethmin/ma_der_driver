import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenHeader, useScreenPalette } from '../components/driver/ScreenHeader';

const FAQ_ITEMS = [
  {
    q: 'How does the Driver Score & Quests program work?',
    a: 'Every completed trip earns +10 Driver Score points and advances your active Daily and Weekly Quest challenges. Hitting targets unlocks cash bonuses (credited into Earnings when claimed) or a 24-hour 0% Commission Pass.',
  },
  {
    q: 'How does turn-by-turn navigation work during a trip?',
    a: 'Tapping Navigate during an active pickup or dropoff launches Google Maps turn-by-turn directions automatically.',
  },
  {
    q: 'How do I update my profile name or vehicle details?',
    a: 'Tap your top-left Profile avatar, open Vehicles & profile, edit your name, vehicle model, license plate, or seat capacity, and tap Save changes.',
  },
  {
    q: 'What should I do if a passenger cancels or I am not receiving alerts?',
    a: 'Make sure the bottom Online toggle is active, verify Incoming Ride Sound and Vibration are switched ON in App Settings, and check your GPS permissions in iOS Settings.',
  },
];

/**
 * Driver FAQ, quick account links, and urgent emergency dialer screen.
 */
export const HelpCentreScreen: React.FC = () => {
  const router = useRouter();
  const palette = useScreenPalette();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const handleEmergencyCall = () => {
    Linking.openURL('tel:191').catch(() => {
      Alert.alert('Emergency Dialer', 'Please dial 191 on your phone for urgent police assistance.');
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader title="Help Centre" subtitle="Driver FAQs & emergency support" />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Emergency Card */}
        <View style={[styles.emergencyCard, { backgroundColor: palette.card, borderColor: palette.borderStrong }]}>
          <View style={styles.emergencyTop}>
            <Ionicons name="warning" size={22} color={palette.icon} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.emergencyTitle, { color: palette.text }]}>Urgent Safety Support</Text>
              <Text style={[styles.emergencySub, { color: palette.subtext }]}>
                Call Lao Emergency Dispatch (191) immediately during any road incident.
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={handleEmergencyCall}
            style={[styles.callBtn, { backgroundColor: palette.danger }]}
            activeOpacity={0.85}
          >
            <Ionicons name="call" size={16} color="#FFFFFF" />
            <Text style={styles.callBtnText}>Call Emergency 191</Text>
          </TouchableOpacity>
        </View>

        {/* Quick Navigation */}
        <Text style={[styles.sectionLabel, { color: palette.subtext }]}>QUICK SHORTCUTS</Text>
        <View style={styles.shortcutRow}>
          <TouchableOpacity
            onPress={() => router.push('/profile')}
            style={[styles.shortcutCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}
          >
            <Ionicons name="person" size={20} color={palette.icon} />
            <Text style={[styles.shortcutText, { color: palette.text }]}>Profile & Vehicle</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/opportunities')}
            style={[styles.shortcutCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}
          >
            <Ionicons name="gift" size={20} color={palette.icon} />
            <Text style={[styles.shortcutText, { color: palette.text }]}>Quests & Promos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/settings')}
            style={[styles.shortcutCard, { backgroundColor: palette.cardMuted, borderColor: palette.border }]}
          >
            <Ionicons name="settings" size={20} color={palette.icon} />
            <Text style={[styles.shortcutText, { color: palette.text }]}>App Settings</Text>
          </TouchableOpacity>
        </View>

        {/* FAQ Accordions */}
        <Text style={[styles.sectionLabel, { color: palette.subtext, marginTop: 4 }]}>
          FREQUENTLY ASKED QUESTIONS
        </Text>
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <TouchableOpacity
              key={item.q}
              onPress={() => setOpenIndex(isOpen ? null : idx)}
              style={[styles.faqCard, { backgroundColor: palette.card, borderColor: palette.border }]}
              activeOpacity={0.85}
            >
              <View style={styles.faqHeader}>
                <Text style={[styles.faqQ, { color: palette.text }]}>{item.q}</Text>
                <Ionicons
                  name={isOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={palette.iconMuted}
                />
              </View>
              {isOpen ? (
                <Text style={[styles.faqA, { color: palette.subtext }]}>{item.a}</Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 42 },
  emergencyCard: { borderRadius: 18, padding: 16, borderWidth: 1.5, gap: 12 },
  emergencyTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  emergencyTitle: { fontSize: 16, fontWeight: '800' },
  emergencySub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  callBtn: {
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  callBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginTop: 4 },
  shortcutRow: { flexDirection: 'row', gap: 8 },
  shortcutCard: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    gap: 6,
  },
  shortcutText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  faqCard: { borderRadius: 16, padding: 15, borderWidth: 1, gap: 8 },
  faqHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  faqQ: { flex: 1, fontSize: 14, fontWeight: '800' },
  faqA: { fontSize: 13, lineHeight: 19, fontWeight: '500' },
});
