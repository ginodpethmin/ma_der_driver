import { DistanceUnit, DriverCommissionAccount } from '../types';

export interface CommissionNoticeDetails {
  title: string;
  reason: string;
  actionHint: string;
  remainingLak: number;
}

/**
 * Formats specific lock/overdue reasons and remaining balance requirements into
 * tailored UI text instead of generic error messages.
 */
export function formatCommissionLockDetails(
  account?: Partial<DriverCommissionAccount> | null,
  serverReason?: string | null
): CommissionNoticeDetails {
  const remainingLak = Math.max(0, Math.round(Number(account?.owedLak || 0)));
  const status = String(account?.accountStatus || 'LOCKED_COMMISSION');
  const rawReason = String(serverReason || account?.lockReason || '').trim();
  const thresholdLak = Math.round(Number(account?.debtThresholdLak || 100000));

  if (status === 'WARNING') {
    const deadlineText = account?.graceDeadlineAt
      ? formatTimeRemaining(account.graceDeadlineAt)
      : 'soon';
    return {
      title: `Commission Due Soon · ${formatLak(remainingLak)}`,
      reason:
        rawReason ||
        `Settlement deadline ${deadlineText} (${formatLak(remainingLak)} owed of ${formatLak(thresholdLak)} cap).`,
      actionHint: `Pay ${formatLak(remainingLak)} via BCEL One / LDB QR before lock`,
      remainingLak,
    };
  }

  if (status === 'SUSPENDED_ADMIN') {
    return {
      title: remainingLak > 0 ? `Account Suspended · ${formatLak(remainingLak)} Due` : 'Account Suspended',
      reason: rawReason || 'Account suspended by operations.',
      actionHint:
        remainingLak > 0
          ? `Remaining ${formatLak(remainingLak)} commission also due before reactivation`
          : 'Contact dispatch support to review suspension',
      remainingLak,
    };
  }

  if (remainingLak > 0) {
    const defaultReason =
      account?.graceDeadlineAt && new Date(account.graceDeadlineAt).getTime() <= Date.now()
        ? `Settlement deadline expired with ${formatLak(remainingLak)} unpaid commission.`
        : remainingLak >= thresholdLak
          ? `Unpaid commission reached the ${formatLak(thresholdLak)} limit (${formatLak(remainingLak)} owed).`
          : `Remaining balance of ${formatLak(remainingLak)} must be settled to reactivate.`;

    return {
      title: `Account Locked · ${formatLak(remainingLak)} to Activate`,
      reason: rawReason || defaultReason,
      actionHint: `Pay remaining ${formatLak(remainingLak)} via BCEL One or LDB QR to activate account`,
      remainingLak,
    };
  }

  return {
    title: 'Account Locked by Dispatch Ops',
    reason: rawReason || 'Locked by administrator. Contact operations to reactivate.',
    actionHint: 'Tap to inspect account status or contact dispatch ops',
    remainingLak: 0,
  };
}

/**
 * Formats an amount in Lao Kip (LAK) consistently across all driver screens.
 */
export function formatLak(amount: number | null | undefined, withSymbol = true): string {
  const numeric = Number(amount || 0);
  const rounded = Math.round(Number.isFinite(numeric) ? numeric : 0);
  const formatted = rounded.toLocaleString('en-US');
  return withSymbol ? `${formatted} ₭` : `${formatted} LAK`;
}

/**
 * Converts kilometers into the driver's preferred display unit ('km' or 'mi').
 */
export function formatDistance(distanceKm: number | null | undefined, unit: DistanceUnit = 'km'): string {
  const km = Number(distanceKm || 0);
  if (!Number.isFinite(km) || km <= 0) {
    return unit === 'mi' ? '0.0 mi' : '0.0 km';
  }
  if (unit === 'mi') {
    return `${(km * 0.621371).toFixed(1)} mi`;
  }
  return `${km.toFixed(1)} km`;
}

/**
 * Formats an ISO timestamp into a concise local date/time string.
 */
export function formatShortDateTime(isoString?: string | null): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Human-readable vehicle type label mapping backend enum codes to UI labels.
 */
export function formatVehicleTypeLabel(vehicleType?: string | null): string {
  const normalized = String(vehicleType || 'taxi').toLowerCase().trim();
  switch (normalized) {
    case 'taxi':
    case 'car':
      return 'Taxi / Car';
    case 'bike':
    case 'moto':
    case 'motorcycle':
      return 'Motorbike';
    case 'tuktuk':
      return 'Tuk-Tuk';
    case 'vip':
      return 'VIP / SUV';
    default:
      return normalized ? normalized.toUpperCase() : 'Taxi / Car';
  }
}

/**
 * Returns remaining countdown label (e.g. "14h 22m left") until an ISO expiration time.
 */
export function formatTimeRemaining(isoString?: string | null): string {
  if (!isoString) return 'Active';
  const target = new Date(isoString).getTime();
  if (Number.isNaN(target)) return 'Active';
  const diffMs = target - Date.now();
  if (diffMs <= 0) return 'Expired';
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

/**
 * Formats driver tenure since profile creation (e.g. "1 yr 4 mo" or "3 mo").
 */
export function formatTenure(joinedAtIso?: string | null): string {
  if (!joinedAtIso) return 'New Partner';
  const start = new Date(joinedAtIso);
  if (Number.isNaN(start.getTime())) return 'New Partner';

  const now = new Date();
  let totalMonths =
    (now.getFullYear() - start.getFullYear()) * 12 +
    (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) {
    totalMonths = Math.max(0, totalMonths - 1);
  }
  if (totalMonths <= 0) return '< 1 mo';

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years > 0 && months > 0) return `${years} yr ${months} mo`;
  if (years > 0) return `${years} yr`;
  return `${months} mo`;
}
