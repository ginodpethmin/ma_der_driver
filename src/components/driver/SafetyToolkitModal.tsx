import {
  Car,
  ChevronRight,
  Grid3X3,
  Radio,
  Shield,
  ShieldCheck,
  Siren,
  Video,
  X,
} from 'lucide-react-native';
import React from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface SafetyToolkitModalProps {
  visible: boolean;
  onClose: () => void;
}

export const SafetyToolkitModal: React.FC<SafetyToolkitModalProps> = ({
  visible,
  onClose,
}) => {
  const insets = useSafeAreaInsets();

  const handleAction = (title: string, message: string, isDestructive = false) => {
    Alert.alert(title, message, [
      isDestructive
        ? { text: 'Call Now', style: 'destructive', onPress: () => {} }
        : { text: 'OK', onPress: () => {} },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const safetyItems = [
    {
      id: '911',
      icon: <Siren size={24} color="#EF4444" strokeWidth={2.4} />,
      title: '911 assistance',
      subtitle: 'Contact emergency services.',
      onPress: () =>
        handleAction(
          '911 Emergency Assistance',
          'Would you like to connect immediately to local emergency dispatch?',
          true
        ),
    },
    {
      id: 'record',
      icon: <Video size={24} color="#111827" strokeWidth={2.2} />,
      title: 'Record My Ride',
      subtitle: 'Record your trips with your phone.',
      hasSetupBadge: true,
      onPress: () =>
        handleAction(
          'Record My Ride',
          'Record audio or video during your trips for added security and evidence.'
        ),
    },
    {
      id: 'follow',
      icon: <Radio size={24} color="#111827" strokeWidth={2.2} />,
      title: 'Follow my ride',
      subtitle: 'Share your location and trip status.',
      onPress: () =>
        handleAction(
          'Follow My Ride',
          'Share your live GPS location and active trip status with trusted emergency contacts.'
        ),
    },
    {
      id: 'pin',
      icon: <Grid3X3 size={24} color="#111827" strokeWidth={2.2} />,
      title: 'PIN verification',
      subtitle: "Use a rider's code to help you pick up the right person.",
      onPress: () =>
        handleAction(
          'PIN Verification',
          'Require riders to provide a 4-digit verification PIN before departing.'
        ),
    },
    {
      id: 'proof',
      icon: <ShieldCheck size={24} color="#111827" strokeWidth={2.2} />,
      title: 'Proof of trip status',
      subtitle: 'Show law enforcement your status.',
      onPress: () =>
        handleAction(
          'Proof of Trip Status',
          'Driver Status: Verified & Registered on Platform.\nVehicle: Active on Duty.'
        ),
    },
    {
      id: 'crash',
      icon: <Car size={24} color="#111827" strokeWidth={2.2} />,
      title: 'Report a crash',
      subtitle: 'Send us details if you get in a crash.',
      onPress: () =>
        handleAction(
          'Report a Crash',
          'Are you or your passengers injured? Connect with 24/7 crash support team.'
        ),
    },
    {
      id: 'hub',
      icon: <Shield size={24} color="#111827" strokeWidth={2.2} />,
      title: 'Safety Hub',
      subtitle: 'View your safety settings and resources.',
      onPress: () =>
        handleAction(
          'Safety Hub',
          'Access community guidelines, safety tips, and insurance documentation.'
        ),
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View
              style={[
                styles.sheetContainer,
                { paddingBottom: Math.max(insets.bottom + 16, 24) },
              ]}
            >
              {/* Header */}
              <View style={styles.headerRow}>
                <View style={styles.headerSpacer} />
                <Text style={styles.headerTitle}>Safety Toolkit</Text>
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.closeButton}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <X size={22} color="#111827" strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              {/* Items List */}
              <ScrollView
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={styles.listContent}
              >
                {safetyItems.map((item, index) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={item.onPress}
                    activeOpacity={0.7}
                    style={[
                      styles.itemRow,
                      index < safetyItems.length - 1 && styles.itemDivider,
                    ]}
                  >
                    <View style={styles.iconCol}>{item.icon}</View>

                    <View style={styles.textCol}>
                      <Text style={styles.itemTitle}>{item.title}</Text>
                      <Text style={styles.itemSubtitle}>{item.subtitle}</Text>
                    </View>

                    {item.hasSetupBadge ? (
                      <View style={styles.setupBadge}>
                        <Text style={styles.setupText}>Set up</Text>
                      </View>
                    ) : (
                      <ChevronRight size={20} color="#9CA3AF" strokeWidth={2} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerSpacer: {
    width: 32,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  closeButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
  },
  listContent: {
    paddingTop: 6,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  itemDivider: {
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  iconCol: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    marginLeft: 14,
    marginRight: 10,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    letterSpacing: -0.2,
  },
  itemSubtitle: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
    lineHeight: 18,
  },
  setupBadge: {
    backgroundColor: '#6EE7B7',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#065F46',
  },
});
