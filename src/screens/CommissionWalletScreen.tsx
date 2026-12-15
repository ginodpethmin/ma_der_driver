import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ScreenHeader, useScreenPalette } from '../components/driver/ScreenHeader';
import { resolveBackendAssetUrl } from '../services/api';
import { useDriverStore } from '../store/useDriverStore';
import {
  formatCommissionLockDetails,
  formatLak,
  formatShortDateTime,
  formatTimeRemaining,
} from '../utils/formatters';

async function copyTextWithFallback(label: string, value: string): Promise<void> {
  try {
    const Clipboard = await import('expo-clipboard');
    if (typeof Clipboard?.setStringAsync === 'function') {
      await Clipboard.setStringAsync(value);
      Alert.alert('Copied', `${label} (${value}) copied to clipboard.`);
      return;
    }
  } catch {
    // Fallback if running a pre-rebuild dev client binary without Clipboard native module
  }
  await Share.share({ message: value });
}

export const CommissionWalletScreen: React.FC = () => {
  const palette = useScreenPalette();
  const overview = useDriverStore((s) => s.commissionOverview);
  const fetchDriverCommission = useDriverStore((s) => s.fetchDriverCommission);
  const createCommissionInvoice = useDriverStore((s) => s.createCommissionInvoice);
  const submitCommissionReceipt = useDriverStore((s) => s.submitCommissionReceipt);

  const [loading, setLoading] = useState(!overview);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedQrId, setSelectedQrId] = useState<string>('');
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [bankRefInput, setBankRefInput] = useState('');
  const [receiptPreviewUri, setReceiptPreviewUri] = useState<string | null>(null);
  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);
  const [submittingProof, setSubmittingProof] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else if (!useDriverStore.getState().commissionOverview) setLoading(true);
      try {
        await fetchDriverCommission();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [fetchDriverCommission]
  );

  useEffect(() => {
    loadData(false);
    const interval = setInterval(() => {
      fetchDriverCommission().catch(() => {});
    }, 6000);
    return () => clearInterval(interval);
  }, [loadData, fetchDriverCommission]);

  const qrCodes = useMemo(() => overview?.qrCodes || [], [overview]);
  useEffect(() => {
    if (!selectedQrId && qrCodes.length > 0) {
      setSelectedQrId(qrCodes[0].id);
    }
  }, [qrCodes, selectedQrId]);

  const account = overview?.account;
  const owedLak = account?.owedLak ?? 0;
  const debtLimitLak = account?.debtThresholdLak ?? 100000;
  const ratePct = account?.commissionRatePercent ?? 8;
  const surplusLak = account?.surplusOffsetLak ?? 0;
  const isLocked =
    account?.accountStatus === 'LOCKED_COMMISSION' || account?.accountStatus === 'SUSPENDED_ADMIN';
  const isWarning = account?.accountStatus === 'WARNING';

  const activeQr = useMemo(
    () => qrCodes.find((q) => q.id === selectedQrId) || qrCodes[0] || null,
    [qrCodes, selectedQrId]
  );

  const openInvoice = useMemo(() => {
    const list = overview?.invoices || [];
    return (
      list.find(
        (inv) =>
          (inv.status === 'OPEN' || inv.status === 'PROOF_SUBMITTED') &&
          new Date(inv.expiresAt).getTime() > Date.now()
      ) || null
    );
  }, [overview]);

  const displayedQrUrl = useMemo(() => {
    if (activeQr?.qrImageUrl) return resolveBackendAssetUrl(activeQr.qrImageUrl);
    if (openInvoice?.qrImageUrl) return resolveBackendAssetUrl(openInvoice.qrImageUrl);
    return '';
  }, [activeQr, openInvoice]);

  const debtProgress = Math.min(1, debtLimitLak > 0 ? owedLak / debtLimitLak : 0);
  const lockDetails = useMemo(
    () => (isLocked || isWarning ? formatCommissionLockDetails(account) : null),
    [isLocked, isWarning, account]
  );

  const handleGenerateInvoice = async () => {
    setCreatingInvoice(true);
    try {
      await createCommissionInvoice(activeQr?.id);
    } catch (err: any) {
      Alert.alert(
        'Cannot Create Invoice',
        err?.response?.data?.error || err?.message || 'Try again in a moment.'
      );
    } finally {
      setCreatingInvoice(false);
    }
  };

  const handlePickReceipt = async () => {
    try {
      const ImagePicker = await import('expo-image-picker');
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(
          'Permission Needed',
          'Allow photo library access to upload your BCEL One or LDB transfer screenshot.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.72,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        if (!asset.base64) {
          Alert.alert('Image Error', 'Could not read image bytes. Choose another screenshot.');
          return;
        }
        setReceiptPreviewUri(asset.uri);
        setReceiptBase64(asset.base64);
      }
    } catch {
      Alert.alert(
        'App Update Required',
        'Rebuild the native app once so photo library picking is enabled, or pay exact amount so bank alerts auto-unlock without a slip.'
      );
    }
  };

  const handleSubmitProof = async () => {
    if (!openInvoice) return;
    if (!receiptBase64) {
      Alert.alert('Receipt Required', 'Select your BCEL One / LDB transfer screenshot first.');
      return;
    }

    setSubmittingProof(true);
    try {
      const res = await submitCommissionReceipt(openInvoice.id, bankRefInput.trim(), receiptBase64);
      setReceiptPreviewUri(null);
      setReceiptBase64(null);
      setBankRefInput('');
      if (res?.autoMatched) {
        Alert.alert(
          'Verified & Unlocked',
          'Your bank alert matched this transfer automatically. You can go online immediately.'
        );
      } else {
        Alert.alert(
          'Receipt Submitted',
          'Your slip is saved. Once the bank credit alert arrives (or Admin reviews), your account unlocks automatically.'
        );
      }
    } catch (err: any) {
      Alert.alert(
        'Upload Rejected',
        err?.response?.data?.error || 'Could not submit transfer receipt.'
      );
    } finally {
      setSubmittingProof(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ScreenHeader
        title="Commission & QR Pay"
        subtitle={`${ratePct}% platform commission settlement (LAK)`}
        rightElement={
          <TouchableOpacity onPress={() => loadData(true)} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={20} color={palette.icon} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={palette.icon}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {loading && !overview ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={palette.icon} />
          </View>
        ) : (
          <>
            {/* Status & Balance Card */}
            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: isLocked ? '#3b0d11' : palette.heroBg,
                  borderColor: isLocked ? '#ef4444' : palette.borderStrong,
                  borderWidth: 1,
                },
              ]}
            >
              <View style={styles.statusRow}>
                <Text style={[styles.heroOverline, { color: palette.heroSubtext }]}>
                  UNPAID {ratePct}% COMMISSION
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: isLocked
                        ? '#ef4444'
                        : isWarning
                          ? '#f59e0b'
                          : 'rgba(16, 185, 129, 0.25)',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      { color: isLocked || isWarning ? '#ffffff' : '#6ee7b7' },
                    ]}
                  >
                    {isLocked ? 'LOCKED' : isWarning ? 'DUE SOON' : 'ACTIVE'}
                  </Text>
                </View>
              </View>

              <Text style={styles.heroAmount}>{formatLak(owedLak)}</Text>

              {account?.graceDeadlineAt ? (
                <Text style={[styles.deadlineText, { color: palette.heroSubtext }]}>
                  Deadline: {formatTimeRemaining(account.graceDeadlineAt)} ({formatShortDateTime(account.graceDeadlineAt)})
                </Text>
              ) : (
                <Text style={[styles.deadlineText, { color: palette.heroSubtext }]}>
                  All commission settled — clear to accept rides
                </Text>
              )}

              {/* Hard Debt Cap Bar */}
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round(debtProgress * 100)}%`,
                      backgroundColor: isLocked ? '#ef4444' : '#ffffff',
                    },
                  ]}
                />
              </View>
              <View style={styles.progressLabels}>
                <Text style={[styles.progressMeta, { color: palette.heroSubtext }]}>
                  Auto-lock ceiling: {formatLak(debtLimitLak)}
                </Text>
                {surplusLak > 0 ? (
                  <Text style={[styles.progressMeta, { color: '#6ee7b7' }]}>
                    Credit offset: {formatLak(surplusLak)}
                  </Text>
                ) : null}
              </View>

              {lockDetails ? (
                <View style={styles.reasonBox}>
                  <Text style={styles.reasonLabel}>
                    {isLocked ? 'WHY ACCOUNT IS LOCKED' : 'ACTION REQUIRED'}
                  </Text>
                  <Text style={styles.reasonBody}>{lockDetails.reason}</Text>
                  <Text style={styles.reasonAction}>{lockDetails.actionHint}</Text>
                </View>
              ) : null}
            </View>

            {account?.activeWaiverUntil ? (
              <View
                style={[
                  styles.bannerCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.borderStrong },
                ]}
              >
                <Ionicons name="shield-checkmark" size={20} color={palette.icon} />
                <Text style={[styles.bannerText, { color: palette.text }]}>
                  0% Commission Pass active ({formatTimeRemaining(account.activeWaiverUntil)})
                </Text>
              </View>
            ) : null}

            {/* Pay via BCEL / LDB QR Section */}
            {owedLak > 0 ? (
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  Pay via BCEL One / LDB QR
                </Text>
                <Text style={[styles.sectionSub, { color: palette.subtext }]}>
                  Transfer the exact generated amount below so incoming BCEL/LDB bank alerts unlock your account automatically.
                </Text>

                {qrCodes.length > 0 ? (
                  <View style={styles.bankTabsRow}>
                    {qrCodes.map((qr) => {
                      const active = activeQr?.id === qr.id;
                      return (
                        <TouchableOpacity
                          key={qr.id}
                          onPress={() => setSelectedQrId(qr.id)}
                          style={[
                            styles.bankTab,
                            {
                              backgroundColor: active ? palette.primary : palette.card,
                              borderColor: active ? palette.primary : palette.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.bankTabText,
                              { color: active ? palette.primaryText : palette.text },
                            ]}
                          >
                            {qr.bankCode}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <View style={[styles.emptyQrBox, { borderColor: palette.border }]}>
                    <Ionicons name="qr-code-outline" size={28} color={palette.subtext} />
                    <Text style={[styles.sectionSub, { color: palette.subtext, textAlign: 'center' }]}>
                      Waiting for Super Admin to upload a BCEL or LDB QR code.
                    </Text>
                  </View>
                )}

                {displayedQrUrl ? (
                  <View style={styles.qrFrame}>
                    <Image
                      source={{ uri: displayedQrUrl }}
                      style={styles.qrImage}
                      resizeMode="contain"
                    />
                    {activeQr ? (
                      <View style={styles.qrMetaWrap}>
                        <Text style={styles.qrTitleText}>{activeQr.displayTitle}</Text>
                        <Text style={styles.qrSubText}>
                          {activeQr.accountName || 'Account'} · {activeQr.accountNumber || '—'}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {!openInvoice ? (
                  <TouchableOpacity
                    onPress={handleGenerateInvoice}
                    disabled={creatingInvoice}
                    style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                      {creatingInvoice
                        ? 'Generating Exact Code...'
                        : `Generate Exact Payment Amount (${formatLak(owedLak)})`}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.invoiceBox}>
                    <View
                      style={[
                        styles.copyRow,
                        { backgroundColor: palette.card, borderColor: palette.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.copyLabel, { color: palette.subtext }]}>
                          TRANSFER THIS EXACT AMOUNT
                        </Text>
                        <Text style={[styles.copyVal, { color: palette.text }]}>
                          {formatLak(openInvoice.exactPayableLak)}
                        </Text>
                        <Text style={[styles.copyHint, { color: palette.subtext }]}>
                          Includes +{openInvoice.uniqueSuffixLak} ₭ auto-match tag (credited to next trips)
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          copyTextWithFallback(
                            'Exact Amount',
                            String(Math.round(openInvoice.exactPayableLak))
                          )
                        }
                        style={[styles.copyBtn, { backgroundColor: palette.primary }]}
                      >
                        <Ionicons name="copy-outline" size={16} color={palette.primaryText} />
                        <Text style={[styles.copyBtnText, { color: palette.primaryText }]}>Copy</Text>
                      </TouchableOpacity>
                    </View>

                    <View
                      style={[
                        styles.copyRow,
                        { backgroundColor: palette.card, borderColor: palette.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.copyLabel, { color: palette.subtext }]}>
                          MEMO / REFERENCE CODE
                        </Text>
                        <Text style={[styles.copyVal, { color: palette.text }]}>
                          {openInvoice.referenceCode}
                        </Text>
                        <Text style={[styles.copyHint, { color: palette.subtext }]}>
                          Status: {openInvoice.status} · Valid {formatTimeRemaining(openInvoice.expiresAt)}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => copyTextWithFallback('Reference Code', openInvoice.referenceCode)}
                        style={[styles.copyBtn, { backgroundColor: palette.primary }]}
                      >
                        <Ionicons name="copy-outline" size={16} color={palette.primaryText} />
                        <Text style={[styles.copyBtnText, { color: palette.primaryText }]}>Copy</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Optional Slip Upload if Bank Webhook has not auto-matched yet */}
                    <View style={[styles.proofWrap, { borderColor: palette.border }]}>
                      <Text style={[styles.proofTitle, { color: palette.text }]}>
                        {openInvoice.status === 'PROOF_SUBMITTED'
                          ? 'Transfer Slip Submitted (Verifying...)'
                          : 'Upload Transfer Screenshot (Backup Review)'}
                      </Text>

                      <TextInput
                        value={bankRefInput}
                        onChangeText={setBankRefInput}
                        placeholder="Optional BCEL/LDB Reference ID (e.g. FT2633...)"
                        placeholderTextColor={palette.subtext}
                        autoCapitalize="characters"
                        style={[
                          styles.inputField,
                          {
                            color: palette.text,
                            backgroundColor: palette.card,
                            borderColor: palette.border,
                          },
                        ]}
                      />

                      {receiptPreviewUri ? (
                        <Image
                          source={{ uri: receiptPreviewUri }}
                          style={styles.slipPreview}
                          resizeMode="contain"
                        />
                      ) : null}

                      <View style={styles.proofBtnsRow}>
                        <TouchableOpacity
                          onPress={handlePickReceipt}
                          style={[
                            styles.secondaryBtn,
                            { borderColor: palette.borderStrong, backgroundColor: palette.card },
                          ]}
                        >
                          <Ionicons name="image-outline" size={18} color={palette.icon} />
                          <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
                            {receiptPreviewUri ? 'Change Slip' : 'Pick Receipt'}
                          </Text>
                        </TouchableOpacity>

                        {receiptBase64 ? (
                          <TouchableOpacity
                            onPress={handleSubmitProof}
                            disabled={submittingProof}
                            style={[styles.submitProofBtn, { backgroundColor: palette.primary }]}
                          >
                            <Text style={[styles.primaryBtnText, { color: palette.primaryText }]}>
                              {submittingProof ? 'Uploading...' : 'Submit Proof'}
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  </View>
                )}
              </View>
            ) : null}

            {/* Ledger History */}
            <Text style={[styles.ledgerHeading, { color: palette.text }]}>
              Recent Commission Activity
            </Text>
            {(overview?.ledger || []).length === 0 ? (
              <View
                style={[
                  styles.emptyLedger,
                  { backgroundColor: palette.cardMuted, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.sectionSub, { color: palette.subtext }]}>
                  Completed rides and QR settlements will appear here automatically.
                </Text>
              </View>
            ) : (
              (overview?.ledger || []).map((entry) => {
                const isCredit = entry.amountLak < 0;
                return (
                  <View
                    key={entry.id}
                    style={[
                      styles.ledgerRow,
                      { backgroundColor: palette.cardMuted, borderColor: palette.border },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.ledgerTitle, { color: palette.text }]}>
                        {entry.note || entry.entryType}
                      </Text>
                      <Text style={[styles.ledgerMeta, { color: palette.subtext }]}>
                        {formatShortDateTime(entry.createdAt)} · Balance {formatLak(entry.owedAfterLak)}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.ledgerAmount,
                        { color: isCredit ? '#10b981' : palette.text },
                      ]}
                    >
                      {isCredit
                        ? `-${formatLak(Math.abs(entry.amountLak))}`
                        : `+${formatLak(entry.amountLak)}`}
                    </Text>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  refreshBtn: { padding: 6 },
  scrollContent: { padding: 18, paddingBottom: 48, gap: 14 },
  loadingWrap: { paddingVertical: 60, alignItems: 'center' },
  heroCard: { borderRadius: 20, padding: 20 },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroOverline: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  heroAmount: { color: '#ffffff', fontSize: 34, fontWeight: '900', marginTop: 8 },
  deadlineText: { fontSize: 12, marginTop: 4 },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginTop: 14,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressMeta: { fontSize: 11, fontWeight: '600' },
  reasonBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    gap: 4,
  },
  reasonLabel: {
    color: '#fca5a5',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  reasonBody: { color: '#ffffff', fontSize: 13, fontWeight: '600', lineHeight: 18 },
  reasonAction: { color: 'rgba(255,255,255,0.82)', fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  bannerText: { fontSize: 13, fontWeight: '700', flex: 1 },
  sectionCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  sectionSub: { fontSize: 12.5, lineHeight: 18 },
  bankTabsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  bankTab: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  bankTabText: { fontSize: 13, fontWeight: '800' },
  emptyQrBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  qrFrame: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  qrImage: { width: 220, height: 220 },
  qrMetaWrap: { alignItems: 'center' },
  qrTitleText: { color: '#111827', fontSize: 14, fontWeight: '800' },
  qrSubText: { color: '#4b5563', fontSize: 12, marginTop: 2 },
  primaryBtn: { borderRadius: 999, paddingVertical: 14, alignItems: 'center', paddingHorizontal: 16 },
  primaryBtnText: { fontSize: 14, fontWeight: '800' },
  invoiceBox: { gap: 10 },
  copyRow: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  copyLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6 },
  copyVal: { fontSize: 20, fontWeight: '900', marginTop: 2 },
  copyHint: { fontSize: 11, marginTop: 2 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  copyBtnText: { fontSize: 12, fontWeight: '800' },
  proofWrap: { borderTopWidth: 1, paddingTop: 12, gap: 10 },
  proofTitle: { fontSize: 13, fontWeight: '800' },
  inputField: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  slipPreview: { width: '100%', height: 180, borderRadius: 12, backgroundColor: '#111827' },
  proofBtnsRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 12,
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '700' },
  submitProofBtn: { flex: 1, borderRadius: 999, paddingVertical: 12, alignItems: 'center' },
  ledgerHeading: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  emptyLedger: { borderRadius: 14, borderWidth: 1, padding: 16, alignItems: 'center' },
  ledgerRow: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ledgerTitle: { fontSize: 13.5, fontWeight: '700' },
  ledgerMeta: { fontSize: 11.5, marginTop: 3 },
  ledgerAmount: { fontSize: 14, fontWeight: '800' },
});
