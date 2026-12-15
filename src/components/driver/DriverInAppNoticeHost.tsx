import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_FONTS } from '../../constants/typography';
import { formatLak } from '../../utils/formatters';
import { useDriverStore } from '../../store/useDriverStore';
import { useScreenPalette } from './ScreenHeader';

const BANNER_AUTO_DISMISS_MS = 6500;

/**
 * Root-level notification host rendering Ma Der Driver's custom floating banner
 * and branded Commission Lock / Dispatch Hold modal instead of default iOS Alert.alert popups.
 */
export const DriverInAppNoticeHost: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const palette = useScreenPalette();

  const inAppBanner = useDriverStore((s) => s.inAppBanner);
  const lockModalNotice = useDriverStore((s) => s.lockModalNotice);
  const dismissInAppBanner = useDriverStore((s) => s.dismissInAppBanner);
  const dismissLockModal = useDriverStore((s) => s.dismissLockModal);

  useEffect(() => {
    if (!inAppBanner) return;
    const timer = setTimeout(() => {
      dismissInAppBanner();
    }, BANNER_AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [inAppBanner, dismissInAppBanner]);

  const bannerColors = (() => {
    if (!inAppBanner) {
      return {
        iconName: 'notifications' as const,
        iconColor: palette.icon,
      };
    }
    switch (inAppBanner.tone) {
      case 'success':
        return {
          iconName: 'checkmark-circle' as const,
          iconColor: palette.isDark ? '#22C55E' : '#16A34A',
        };
      case 'warning':
        return {
          iconName: 'time' as const,
          iconColor: palette.isDark ? '#FBBF24' : '#D97706',
        };
      case 'danger':
        return {
          iconName: 'alert-circle' as const,
          iconColor: '#EF4444',
        };
      case 'promotion':
        return {
          iconName: 'gift' as const,
          iconColor: palette.isDark ? '#FFD700' : '#CA8A04',
        };
      default:
        return {
          iconName: 'megaphone' as const,
          iconColor: palette.icon,
        };
    }
  })();

  const handleBannerAction = () => {
    const route = inAppBanner?.actionRoute;
    dismissInAppBanner();
    if (route) {
      setTimeout(() => {
        router.push(route as any);
      }, 60);
    }
  };

  const handleLockPrimaryAction = () => {
    const route = lockModalNotice?.primaryRoute;
    dismissLockModal();
    if (route) {
      setTimeout(() => {
        router.push(route as any);
      }, 60);
    }
  };

  return (
    <>
      {inAppBanner ? (
        <View
          pointerEvents="box-none"
          style={[styles.bannerContainer, { top: Math.max(insets.top + 8, 18) }]}
        >
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={inAppBanner.actionRoute ? handleBannerAction : dismissInAppBanner}
            style={[
              styles.bannerCard,
              {
                backgroundColor: palette.isDark ? '#1C1C1E' : '#FFFFFF',
                borderColor: palette.borderStrong,
              },
            ]}
          >
            <View style={styles.bannerIconWrap}>
              <Ionicons name={bannerColors.iconName} size={26} color={bannerColors.iconColor} />
            </View>

            <View style={styles.bannerTextWrap}>
              <Text
                style={[styles.bannerTitle, { color: palette.text }]}
                numberOfLines={1}
              >
                {inAppBanner.title}
              </Text>
              {inAppBanner.body ? (
                <Text
                  style={[styles.bannerBody, { color: palette.subtext }]}
                  numberOfLines={2}
                >
                  {inAppBanner.body}
                </Text>
              ) : null}
            </View>

            {inAppBanner.actionLabel && inAppBanner.actionRoute ? (
              <TouchableOpacity
                onPress={handleBannerAction}
                style={[
                  styles.bannerCtaPill,
                  { backgroundColor: palette.primary },
                ]}
                activeOpacity={0.85}
              >
                <Text style={[styles.bannerCtaText, { color: palette.primaryText }]}>
                  {inAppBanner.actionLabel}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={dismissInAppBanner}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.bannerCloseBtn}
              >
                <Ionicons name="close" size={18} color={palette.subtext} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </View>
      ) : null}

      <Modal
        visible={Boolean(lockModalNotice)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={dismissLockModal}
      >
        <View style={styles.modalBackdrop}>
          {lockModalNotice ? (
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <View style={styles.modalIconWrap}>
                <Ionicons
                  name={lockModalNotice.kind === 'lock' ? 'lock-closed' : 'power'}
                  size={42}
                  color={lockModalNotice.kind === 'lock' ? '#EF4444' : palette.warning}
                />
              </View>

              <Text style={[styles.modalTitle, { color: palette.text }]}>
                {lockModalNotice.title}
              </Text>

              <Text style={[styles.modalSubtitle, { color: palette.subtext }]}>
                {lockModalNotice.kind === 'lock'
                  ? 'Your driver dispatch status has been paused until settlement is verified.'
                  : 'Your live dispatch availability has been updated by an administrator.'}
              </Text>

              <View
                style={[
                  styles.reasonBox,
                  {
                    backgroundColor: palette.cardMuted,
                    borderColor: palette.border,
                  },
                ]}
              >
                <View style={styles.reasonLabelRow}>
                  <Ionicons name="document-text-outline" size={14} color={palette.subtext} />
                  <Text style={[styles.reasonLabel, { color: palette.subtext }]}>
                    {lockModalNotice.kind === 'lock' ? 'LOCK REASON' : 'NOTICE DETAILS'}
                  </Text>
                </View>
                <Text style={[styles.reasonValue, { color: palette.text }]}>
                  {lockModalNotice.reason}
                </Text>

                {lockModalNotice.remainingLak > 0 ? (
                  <View
                    style={[
                      styles.balanceRow,
                      { borderTopColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.balanceLabel, { color: palette.subtext }]}>
                      Balance to Activate
                    </Text>
                    <Text style={[styles.balanceValue, { color: palette.text }]}>
                      {formatLak(lockModalNotice.remainingLak)}
                    </Text>
                  </View>
                ) : null}
              </View>

              {lockModalNotice.actionHint ? (
                <Text style={[styles.hintText, { color: palette.subtext }]}>
                  {lockModalNotice.actionHint}
                </Text>
              ) : null}

              <TouchableOpacity
                onPress={handleLockPrimaryAction}
                activeOpacity={0.88}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: palette.primary },
                ]}
              >
                <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                  {lockModalNotice.primaryLabel}
                </Text>
              </TouchableOpacity>

              {lockModalNotice.primaryRoute ? (
                <TouchableOpacity
                  onPress={dismissLockModal}
                  activeOpacity={0.8}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: palette.cardMuted,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
                    Later
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  bannerContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 999,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 16,
    elevation: 14,
  },
  bannerIconWrap: {
    width: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextWrap: {
    flex: 1,
  },
  bannerTitle: {
    fontFamily: APP_FONTS.outfitBold,
    fontSize: 14,
  },
  bannerBody: {
    fontFamily: APP_FONTS.outfitRegular,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  bannerCtaPill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  bannerCtaText: {
    fontFamily: APP_FONTS.outfitBold,
    fontSize: 12,
  },
  bannerCloseBtn: {
    padding: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  modalCard: {
    width: '100%',
    maxWidth: 390,
    borderRadius: 28,
    borderWidth: 1,
    paddingVertical: 24,
    paddingHorizontal: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 20,
  },
  modalIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontFamily: APP_FONTS.outfitExtraBold,
    fontSize: 20,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontFamily: APP_FONTS.outfitRegular,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
    paddingHorizontal: 6,
  },
  reasonBox: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    marginTop: 16,
  },
  reasonLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  reasonLabel: {
    fontFamily: APP_FONTS.outfitBold,
    fontSize: 11,
    letterSpacing: 0.8,
  },
  reasonValue: {
    fontFamily: APP_FONTS.outfitSemiBold,
    fontSize: 13.5,
    lineHeight: 19,
  },
  balanceRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balanceLabel: {
    fontFamily: APP_FONTS.outfitMedium,
    fontSize: 12.5,
  },
  balanceValue: {
    fontFamily: APP_FONTS.outfitExtraBold,
    fontSize: 15,
  },
  hintText: {
    fontFamily: APP_FONTS.outfitRegular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 17,
  },
  primaryBtn: {
    width: '100%',
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  primaryBtnText: {
    fontFamily: APP_FONTS.outfitBold,
    fontSize: 15,
  },
  secondaryBtn: {
    width: '100%',
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  secondaryBtnText: {
    fontFamily: APP_FONTS.outfitSemiBold,
    fontSize: 14,
  },
});
