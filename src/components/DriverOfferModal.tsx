import { ArrowRight, X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../constants/theme';
import { Ride } from '../types';

interface DriverOfferModalProps {
  visible: boolean;
  ride: Ride | null;
  onClose: () => void;
  onSubmitBid: (rideId: string, amount: number) => void;
}

export const DriverOfferModal: React.FC<DriverOfferModalProps> = ({
  visible,
  ride,
  onClose,
  onSubmitBid,
}) => {
  const insets = useSafeAreaInsets();
  const [customFare, setCustomFare] = useState<string>('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible && ride) {
      const baseFare = Number(ride.offerFareLak || ride.finalFareLak || 0);
      setCustomFare(baseFare > 0 ? baseFare.toString() : '');
    }
  }, [visible, ride]);

  if (!ride) return null;

  const currentFare = parseInt(customFare || '0', 10);

  const handleTextChange = (text: string) => {
    // Strip non-numeric characters cleanly
    const sanitized = text.replace(/[^0-9]/g, '');
    setCustomFare(sanitized);
  };

  const handleSubmitCustom = () => {
    const amount = parseInt(customFare, 10);
    if (!isNaN(amount) && amount > 0) {
      onSubmitBid(ride.id, amount);
      onClose();
    }
  };

  const handleModalShow = () => {
    setTimeout(() => {
      inputRef.current?.focus();
    }, Platform.OS === 'android' ? 100 : 50);
  };

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
      statusBarTranslucent={true}
      onShow={handleModalShow}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View
            style={[
              styles.modalContent,
              { paddingBottom: Math.max(insets.bottom + 16, 24) },
            ]}
          >
            {/* Header */}
            <View style={styles.headerRow}>
              <Text style={styles.headerTitle}>Offer your fare</Text>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeButton}
                activeOpacity={0.7}
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
              >
                <X size={20} color="#374151" />
              </TouchableOpacity>
            </View>

            {/* Custom Fare Input Box */}
            <View style={styles.inputContainer}>
              <Text style={styles.currencyPrefix}>₭</Text>
              <TextInput
                ref={inputRef}
                value={customFare}
                onChangeText={handleTextChange}
                keyboardType="number-pad"
                placeholder="Enter fare in LAK"
                placeholderTextColor="#9ca3af"
                style={styles.textInput}
                selectTextOnFocus={true}
                maxLength={9}
              />
              <Text style={styles.currencySuffix}>LAK</Text>
            </View>

            {/* Submit Offer Button */}
            <TouchableOpacity
              onPress={handleSubmitCustom}
              style={[
                styles.submitButton,
                { opacity: currentFare > 0 ? 1 : 0.6 },
              ]}
              disabled={currentFare <= 0}
              activeOpacity={0.85}
            >
              <Text style={styles.submitButtonText}>
                Offer LAK {currentFare ? currentFare.toLocaleString() : '0'}
              </Text>
              <ArrowRight
                size={18}
                color={COLORS.primaryForeground || '#1E2723'}
              />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 24,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: COLORS.primary || '#FFD700',
  },
  currencyPrefix: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0f172a',
    marginRight: 6,
  },
  textInput: {
    flex: 1,
    fontSize: 24,
    fontWeight: '900',
    color: '#0f172a',
  },
  currencySuffix: {
    fontSize: 14,
    fontWeight: '800',
    color: '#6b7280',
    marginLeft: 6,
  },
  submitButton: {
    backgroundColor: COLORS.primary || '#FFD700',
    paddingVertical: 16,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.primary || '#FFD700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 8,
  },
  submitButtonText: {
    color: COLORS.primaryForeground || '#1E2723',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});