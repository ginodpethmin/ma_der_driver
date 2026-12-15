import { AlertCircle, HelpCircle } from 'lucide-react-native';
import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

interface TripCancelledModalProps {
  visible: boolean;
  reason?: string;
  riderName?: string;
  isPendingRequest?: boolean;
  isParcel?: boolean;
  onAcknowledge: () => void;
}

export const TripCancelledModal: React.FC<TripCancelledModalProps> = ({
  visible,
  reason,
  riderName,
  isPendingRequest = false,
  isParcel = false,
  onAcknowledge,
}) => {
  if (!visible) return null;

  const displayReason = reason?.trim()
    ? reason.trim()
    : isParcel
      ? 'Sender cancelled the parcel delivery'
      : 'Rider cancelled the ride';

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onAcknowledge}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Alert Icon Badge */}
          <View style={styles.iconBadge}>
            <AlertCircle size={36} color="#dc2626" strokeWidth={2.4} />
          </View>

          {/* Main Title */}
          <Text style={styles.title}>
            {isParcel
              ? isPendingRequest
                ? 'Parcel Request Cancelled'
                : 'Parcel Delivery Cancelled'
              : isPendingRequest
                ? 'Ride Request Cancelled'
                : 'Trip Cancelled by Rider'}
          </Text>

          {/* Optional Rider / Sender Tag */}
          {riderName ? (
            <Text style={styles.riderSubtitle}>
              {isParcel ? 'Sender' : 'Passenger'}: {riderName}
            </Text>
          ) : (
            <Text style={styles.riderSubtitle}>
              {isParcel
                ? 'The sender has cancelled this parcel delivery'
                : 'The passenger has cancelled this request'}
            </Text>
          )}

          {/* Reason Card */}
          <View style={styles.reasonCard}>
            <View style={styles.reasonHeaderRow}>
              <HelpCircle size={14} color="#64748b" strokeWidth={2.2} />
              <Text style={styles.reasonLabel}>REASON FOR CANCELLATION</Text>
            </View>
            <Text style={styles.reasonText}>"{displayReason}"</Text>
          </View>

          {/* Reassurance Note */}
          <View style={styles.noteContainer}>
            <Text style={styles.noteText}>
              This cancellation is free of charge. Your driver account is active, and you remain online to receive new trip requests.
            </Text>
          </View>

          {/* Primary Action Button */}
          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.85}
            onPress={onAcknowledge}
          >
            <Text style={styles.actionBtnText}>Back to Online Map</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 28,
    width: '100%',
    maxWidth: 380,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 16,
  },
  iconBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#fee2e2',
    borderWidth: 2,
    borderColor: '#fecaca',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 4,
  },
  riderSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 18,
  },
  reasonCard: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    marginBottom: 16,
  },
  reasonHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  reasonLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.8,
  },
  reasonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    lineHeight: 22,
  },
  noteContainer: {
    width: '100%',
    backgroundColor: '#f0fdf4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 20,
  },
  noteText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#166534',
    textAlign: 'center',
    lineHeight: 18,
  },
  actionBtn: {
    width: '100%',
    backgroundColor: '#facc15',
    paddingVertical: 16,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#eab308',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
});
