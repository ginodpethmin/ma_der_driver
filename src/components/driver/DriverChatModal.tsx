import {
  Phone,
  Send,
  X,
  Check,
  CheckCheck,
} from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ride } from '../../types';
import { useDriverStore } from '../../store/useDriverStore';
import { sendDriverChatMessage, markDriverChatRead } from '../../hooks/useDriverSocket';

interface DriverChatModalProps {
  visible: boolean;
  activeTrip: Ride;
  onClose: () => void;
}

const QUICK_REPLIES = [
  "I've arrived",
  "OK, got it!",
  "I'm on my way",
  "Waiting outside",
  "In traffic, 2 mins away",
];

export const DriverChatModal: React.FC<DriverChatModalProps> = ({
  visible,
  activeTrip,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);
  const [inputMessage, setInputMessage] = useState<string>('');

  const messages = useDriverStore((s) => s.messages);
  const fetchRideMessages = useDriverStore((s) => s.fetchRideMessages);
  const markMessagesAsRead = useDriverStore((s) => s.markMessagesAsRead);

  // Sync and mark read when modal becomes visible
  useEffect(() => {
    if (visible && activeTrip?.id) {
      fetchRideMessages(activeTrip.id);
      markDriverChatRead(activeTrip.id);
      markMessagesAsRead();
    }
  }, [visible, activeTrip?.id, fetchRideMessages, markMessagesAsRead]);

  // Auto scroll to bottom when messages update
  useEffect(() => {
    if (messages.length > 0 && visible) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 150);
    }
  }, [messages.length, visible]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || !activeTrip?.id) return;

    if (!textToSend) {
      setInputMessage('');
    }

    await sendDriverChatMessage(activeTrip.id, text);
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleCallPassenger = () => {
    const phone = activeTrip.riderPhone || '02055512345';
    Linking.openURL('tel:' + phone).catch(() => {
      Alert.alert('Call Failed', 'Cannot dial ' + phone + ' on this device.');
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 bg-white"
      >
        {/* Top Header */}
        <View
          className="flex-row items-center justify-between px-5 pb-3 border-b border-gray-100 bg-white"
          style={{ paddingTop: Math.max(insets.top + 8, 20) }}
        >
          <TouchableOpacity
            onPress={onClose}
            className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center"
            activeOpacity={0.8}
          >
            <X size={22} color="#1f2937" />
          </TouchableOpacity>

          <View className="flex-1 ml-4 mr-2">
            <Text className="text-gray-900 text-xl font-black" numberOfLines={1}>
              {activeTrip.serviceType === 'parcel'
                ? activeTrip.parcelDetails?.senderName || activeTrip.riderName || 'Sender'
                : activeTrip.riderName || 'Passenger'}
            </Text>
            <Text className="text-gray-400 text-xs font-semibold">
              {activeTrip.serviceType === 'parcel' ? 'Live Parcel Chat' : 'Live Trip Chat'}
            </Text>
          </View>

          {/* Blue Phone Call Button */}
          <TouchableOpacity
            onPress={handleCallPassenger}
            activeOpacity={0.85}
            className="w-11 h-11 rounded-full bg-blue-600 items-center justify-center shadow-md"
          >
            <Phone size={20} color="#ffffff" fill="#ffffff" />
          </TouchableOpacity>
        </View>

        {/* Chat Messages Body */}
        <ScrollView
          ref={scrollViewRef}
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {/* Safety Warning Notice */}
          <Text className="text-gray-400 font-medium text-xs text-center px-6 mb-4">
            Keep your account safe - never share personal or account information in this chat
          </Text>

          {messages.length === 0 ? (
            <View className="py-12 items-center justify-center">
              <Text className="text-gray-400 text-sm font-medium text-center">
                No messages yet. Send a quick update or message to your passenger.
              </Text>
            </View>
          ) : (
            messages.map((msg) => {
              const isDriver = msg.sender === 'driver';
              const isRead = msg.status === 'read';
              return (
                <View
                  key={msg.id}
                  className={`mb-3 max-w-[82%] rounded-2xl px-4 py-3 ${
                    isDriver
                      ? 'self-end bg-blue-600 rounded-br-sm'
                      : 'self-start bg-gray-100 rounded-bl-sm border border-gray-200'
                  }`}
                >
                  <Text
                    className={`text-base font-semibold leading-5 ${
                      isDriver ? 'text-white' : 'text-gray-900'
                    }`}
                  >
                    {msg.text}
                  </Text>
                  <View className="flex-row items-center justify-end mt-1 space-x-1">
                    <Text
                      className={`text-[10px] font-bold ${
                        isDriver ? 'text-blue-100' : 'text-gray-400'
                      }`}
                    >
                      {msg.timestamp || 'Now'}
                    </Text>
                    {isDriver && (
                      <View className="ml-1">
                        {isRead ? (
                          <CheckCheck size={14} color="#93C5FD" strokeWidth={2.5} />
                        ) : (
                          <Check size={14} color="#BFDBFE" strokeWidth={2.5} />
                        )}
                      </View>
                    )}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Bottom Section: Quick Replies + Input Field inside Safe Area */}
        <View
          className="bg-white border-t border-gray-100 px-4 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom + 8, 16) }}
        >
          {/* Quick Reply Chips Horizontal Scroll */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mb-3"
          >
            {QUICK_REPLIES.map((reply, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => handleSendMessage(reply)}
                className="bg-gray-100 border border-gray-200 px-4 py-2 rounded-full mr-2"
                activeOpacity={0.7}
              >
                <Text className="text-gray-800 font-bold text-sm">
                  {reply}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Text Input Row */}
          <View className="flex-row items-center gap-2">
            <TextInput
              value={inputMessage}
              onChangeText={setInputMessage}
              placeholder="Message..."
              placeholderTextColor="#9ca3af"
              className="flex-1 bg-gray-100 px-4 py-3.5 rounded-full text-gray-900 text-base font-medium border border-gray-200"
              returnKeyType="send"
              onSubmitEditing={() => handleSendMessage()}
            />

            <TouchableOpacity
              onPress={() => handleSendMessage()}
              disabled={!inputMessage.trim()}
              className={`w-12 h-12 rounded-full items-center justify-center ${
                inputMessage.trim() ? 'bg-blue-600' : 'bg-gray-100'
              }`}
              activeOpacity={0.8}
            >
              <Send
                size={20}
                color={inputMessage.trim() ? '#ffffff' : '#9ca3af'}
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
