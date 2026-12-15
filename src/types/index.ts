export type UserRole = 'RIDER' | 'DRIVER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
}

export interface DriverProfile extends User {
  rating: number;
  preferredLanguage?: 'en' | 'lo';
  vehicleId?: string;
  vehicleType?: string;
  vehiclePlate?: string;
  vehicleModel?: string;
  vehicleCapacity?: number;
  isOnline?: boolean;
}

export type MapThemeMode = 'auto' | 'light' | 'dark';
export type PreferredNavApp = 'google' | 'apple' | 'waze';
export type DistanceUnit = 'km' | 'mi';

export interface DriverAppSettings {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  mapThemeMode: MapThemeMode;
  preferredNavApp: PreferredNavApp;
  distanceUnit: DistanceUnit;
  preferredLanguage: 'en' | 'lo';
}

export interface DriverParcelDetails {
  size?: 'small' | 'medium' | 'large' | string;
  weightLabel?: string;
  customWeightKg?: string;
  itemCategory?: string;
  senderName?: string;
  senderPhone?: string;
  pickupNote?: string;
  recipientName?: string;
  recipientPhone?: string;
  dropoffNote?: string;
  isFragile?: boolean;
  keepUpright?: boolean;
  fragileFeeLak?: number;
  keepUprightFeeLak?: number;
  handlingFeeLak?: number;
  payer?: 'sender' | 'receiver' | string;
  driverNote?: string;
}

export interface RideHistoryItem {
  id: string;
  riderId: string;
  driverId?: string | null;
  vehicleType: string;
  serviceType?: 'ride' | 'parcel';
  parcelDetails?: DriverParcelDetails | null;
  pickupAddress: string;
  pickupLat?: number;
  pickupLng?: number;
  dropoffAddress: string;
  dropoffLat?: number;
  dropoffLng?: number;
  estimatedFareLak: number;
  finalFareLak: number;
  distanceKm: number;
  durationMinutes: number;
  status: string;
  driverName?: string;
  vehicleModel?: string;
  plateNumber?: string;
  riderName?: string;
  riderRating?: number;
  createdAt: string;
  updatedAt: string;
}

export interface RecentPayoutItem {
  id: string;
  kind: 'TRIP' | 'PROMO_BONUS' | string;
  title: string;
  subtitle: string;
  amountLak: number;
  createdAt: string;
}

export interface LastTripSummary {
  id: string;
  dropoffAddress: string;
  pickupAddress: string;
  fareLak: number;
  distanceKm: number;
  completedAt: string;
}

export interface DriverEarningsSummary {
  driverId: string;
  todayTripsEarningsLak: number;
  todayBonusLak: number;
  todayEarningsLak: number;
  todayTrips: number;
  weekTripsEarningsLak: number;
  weekBonusLak: number;
  weekEarningsLak: number;
  weekTrips: number;
  totalTripsEarningsLak: number;
  bonusEarningsLak: number;
  totalEarningsLak: number;
  pendingBonusLak: number;
  totalTrips: number;
  activeCommissionWaiverUntil?: string | null;
  commissionAccount?: DriverCommissionAccount | null;
  lastTrip?: LastTripSummary | null;
  recentPayouts: RecentPayoutItem[];
}

export interface DriverCommissionAccount {
  driverId: string;
  owedLak: number;
  surplusOffsetLak: number;
  oldestUnpaidAt?: string | null;
  graceDeadlineAt?: string | null;
  accountStatus: 'ACTIVE' | 'WARNING' | 'LOCKED_COMMISSION' | 'SUSPENDED_ADMIN' | string;
  lockedAt?: string | null;
  lockReason?: string;
  debtThresholdLak: number;
  commissionRatePercent: number;
  gracePeriodHours: number;
  activeWaiverUntil?: string | null;
}

export interface DriverPaymentQRConfig {
  id: string;
  bankCode: 'BCEL' | 'LDB' | 'OTHER' | string;
  displayTitle: string;
  accountName: string;
  accountNumber: string;
  qrImageUrl: string;
  isActive: boolean;
}

export interface CommissionLedgerEntry {
  id: string;
  rideId?: string;
  invoiceId?: string;
  entryType: string;
  amountLak: number;
  owedAfterLak: number;
  note: string;
  createdAt: string;
}

export interface DriverCommissionInvoice {
  id: string;
  driverId: string;
  qrConfigId?: string;
  qrBankCode?: string;
  qrTitle?: string;
  qrImageUrl?: string;
  qrAccountName?: string;
  qrAccountNumber?: string;
  referenceCode: string;
  baseOwedLak: number;
  uniqueSuffixLak: number;
  exactPayableLak: number;
  hasReceipt: boolean;
  submittedBankRef?: string;
  fraudFlags: string[];
  status: 'OPEN' | 'PROOF_SUBMITTED' | 'PAID_AUTO' | 'PAID_MANUAL' | 'REJECTED' | 'EXPIRED' | string;
  rejectionReason?: string;
  expiresAt: string;
  paidAt?: string | null;
  createdAt: string;
}

export interface DriverCommissionOverview {
  account: DriverCommissionAccount;
  qrCodes: DriverPaymentQRConfig[];
  invoices: DriverCommissionInvoice[];
  ledger: CommissionLedgerEntry[];
}

export interface DriverQuest {
  id: string;
  code: string;
  title: string;
  description: string;
  cadence: 'DAILY' | 'WEEKLY' | string;
  periodKey: string;
  targetTrips: number;
  completedTrips: number;
  scorePointsReward: number;
  promoType: 'BONUS_CASH' | 'COMMISSION_WAIVER' | string;
  promoTitle: string;
  promoValueLak: number;
  promoPercent: number;
  status: 'IN_PROGRESS' | 'COMPLETED' | string;
  endsAt: string;
  completedAt?: string | null;
}

export interface DriverPromotion {
  id: string;
  questId?: string | null;
  periodKey: string;
  title: string;
  description: string;
  promoType: 'BONUS_CASH' | 'COMMISSION_WAIVER' | string;
  bonusAmountLak: number;
  commissionDiscountPercent: number;
  status: 'UNLOCKED' | 'ACTIVE' | 'CLAIMED' | 'EXPIRED' | string;
  unlockedAt: string;
  expiresAt?: string | null;
  claimedAt?: string | null;
}

export interface DriverScoreEvent {
  id: string;
  sourceType: 'TRIP_COMPLETED' | 'QUEST_COMPLETED' | 'FIVE_STAR_RATING' | string;
  referenceId: string;
  points: number;
  description: string;
  createdAt: string;
}

export interface DriverQuestsSummary {
  driverId: string;
  totalScorePoints: number;
  todayCompletedTrips: number;
  weekCompletedTrips: number;
  unlockedPromosCount: number;
  activeQuests: DriverQuest[];
  promotions: DriverPromotion[];
  recentScoreEvents: DriverScoreEvent[];
}

export interface DriverPerformanceStats {
  driverId: string;
  rating: number;
  scorePoints: number;
  completedTrips: number;
  cancelledTrips: number;
  completionRate: number;
  acceptanceRate: number;
  cancellationRate: number;
  joinedAt?: string;
  proTierActive?: boolean;
  totalDistanceKm: number;
  averageFareLak: number;
  totalEarningsLak: number;
  vehicle?: {
    id: string;
    driverId: string;
    model: string;
    plateNumber: string;
    vehicleType: string;
    capacity: number;
  } | null;
}

export interface DriverReferralItem {
  id: string;
  refereeId: string;
  refereeName: string;
  status: 'PENDING' | 'QUALIFIED' | 'REWARDED' | string;
  rewardLak: number;
  targetTrips: number;
  refereeCompletedTrips: number;
  createdAt: string;
  rewardedAt?: string | null;
}

export interface DriverReferralSummary {
  driverId: string;
  referralCode: string;
  rewardPerInviteLak: number;
  targetTripsPerInvite: number;
  invitedCount: number;
  qualifiedCount: number;
  totalEarnedLak: number;
  appliedCode?: string;
  referrals: DriverReferralItem[];
}

export interface Vehicle {
  id: string;
  driverId: string;
  make: string;
  model: string;
  plateNumber: string;
  color: string;
  type: string;
}

export type RideStatus =
  | 'REQUESTED'
  | 'SEARCHING'
  | 'BIDDING'
  | 'PENDING'
  | 'ACCEPTED'
  | 'BID_ACCEPTED'
  | 'OFFER_ACCEPTED'
  | 'HEADING_TO_PICKUP'
  | 'DRIVER_ARRIVED'
  | 'ARRIVED'
  | 'IN_TRANSIT'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export type TripStage =
  | 'SEARCHING'
  | 'BIDDING'
  | 'ACCEPTED'
  | 'HEADING_TO_PICKUP'
  | 'DRIVER_ARRIVED'
  | 'ARRIVED'
  | 'IN_TRANSIT'
  | 'COMPLETED';

export interface Bid {
  id: string;
  rideId: string;
  driverId: string;
  amountLak: number;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
  driverName?: string;
  driverRating?: number;
  driverVehicle?: string;
  createdAt?: string;
}

export interface Ride {
  id: string;
  riderId: string;
  driverId?: string | null;
  status: RideStatus;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  dropoffAddress: string;
  dropoffLat: number;
  dropoffLng: number;
  offerFareLak: number;
  finalFareLak?: number | null;
  riderName?: string;
  riderPhone?: string;
  riderRating?: number;
  vehicleType?: string;
  serviceType?: 'ride' | 'parcel';
  parcelDetails?: DriverParcelDetails | null;
  tripDistanceKm?: number;
  pickupDistanceAwayKm?: number;
  distanceKm?: number;
  createdAt?: string;
}

export interface WebSocketMessage {
  event?: string;
  type?: string;
  action?: string;
  msg_type?: string;
  data?: any;
  payload?: any;
  ride?: any;
}

export interface CancellationNotice {
  rideId: string;
  reason: string;
  riderName?: string;
  cancelledAt?: number;
}

export interface ChatMessage {
  id: string;
  rideId: string;
  sender: 'driver' | 'rider';
  senderRole?: 'driver' | 'rider';
  senderId?: string;
  text: string;
  status: 'sent' | 'delivered' | 'read';
  createdAt?: string;
  timestamp?: string;
}

export interface PeakZone {
  id: string;
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  demandLevel: 'MODERATE' | 'HIGH' | 'VERY_HIGH' | string;
  surgeMultiplier: number;
  timeWindow: string;
  isActive: boolean;
  updatedAt: string;
}

export interface BroadcastNotification {
  id: string;
  audience: string;
  category: string;
  title: string;
  body: string;
  deepLinkRoute?: string;
  deliveryCount?: number;
  createdAt: string;
}
