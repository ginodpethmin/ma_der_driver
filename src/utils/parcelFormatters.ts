import { DriverParcelDetails } from '../types';

const SIZE_META: Record<
  string,
  { title: string; defaultWeight: string; dimensions: string }
> = {
  small: { title: 'Small', defaultWeight: '1 - 5 kg', dimensions: '40 × 40 × 20 cm' },
  medium: { title: 'Medium', defaultWeight: '5 - 15 kg', dimensions: '50 × 50 × 40 cm' },
  large: { title: 'Large', defaultWeight: '15 - 40 kg', dimensions: '80 × 70 × 60 cm' },
};

const CATEGORY_LABELS: Record<string, string> = {
  documents: 'Document',
  document: 'Document',
  food: 'Food',
  clothes: 'Clothes',
  clothing: 'Clothes',
  medicine: 'Medicine',
  books: 'Books',
  electronics: 'Electronics',
  fragile: 'Fragile / Cake',
  fragile_cake: 'Fragile / Cake',
  other: 'Others',
};

export function getParcelSizeTitle(size?: string): string {
  const key = String(size || 'small').toLowerCase();
  return SIZE_META[key]?.title || 'Small';
}

export function getParcelWeightText(parcel?: DriverParcelDetails | null): string {
  if (!parcel) return '1 - 5 kg';
  if (parcel.weightLabel && parcel.weightLabel.trim().length > 0) {
    return parcel.weightLabel.trim();
  }
  if (parcel.customWeightKg && parcel.customWeightKg.trim().length > 0) {
    return `${parcel.customWeightKg.trim()} kg`;
  }
  const key = String(parcel.size || 'small').toLowerCase();
  return SIZE_META[key]?.defaultWeight || '1 - 5 kg';
}

export function getParcelDimensions(size?: string): string {
  const key = String(size || 'small').toLowerCase();
  return SIZE_META[key]?.dimensions || '25 × 35 × 30 cm';
}

export function getParcelCategoryLabel(category?: string): string {
  const key = String(category || 'other').toLowerCase();
  return CATEGORY_LABELS[key] || 'Parcel';
}

export const PARCEL_HANDLING_FEES = {
  fragileLAK: 5000,
  keepUprightLAK: 5000,
} as const;

export interface ParcelHandlingSummary {
  isFragile: boolean;
  keepUpright: boolean;
  fragileFeeLak: number;
  keepUprightFeeLak: number;
  totalHandlingFeeLak: number;
  labels: string[];
  labelText: string;
  detailText: string;
}

export function getParcelHandlingSummary(
  parcel?: DriverParcelDetails | null
): ParcelHandlingSummary {
  const isFragile = Boolean(parcel?.isFragile);
  const keepUpright = Boolean(parcel?.keepUpright);
  const fragileFeeLak = isFragile
    ? Number(parcel?.fragileFeeLak) > 0
      ? Number(parcel?.fragileFeeLak)
      : PARCEL_HANDLING_FEES.fragileLAK
    : 0;
  const keepUprightFeeLak = keepUpright
    ? Number(parcel?.keepUprightFeeLak) > 0
      ? Number(parcel?.keepUprightFeeLak)
      : PARCEL_HANDLING_FEES.keepUprightLAK
    : 0;
  const computedTotal = fragileFeeLak + keepUprightFeeLak;
  const totalHandlingFeeLak =
    computedTotal > 0
      ? computedTotal
      : Number(parcel?.handlingFeeLak) > 0
        ? Number(parcel?.handlingFeeLak)
        : 0;

  const labels: string[] = [];
  const detailParts: string[] = [];
  if (isFragile) {
    labels.push('Fragile');
    detailParts.push(`Fragile (+₭ ${fragileFeeLak.toLocaleString()})`);
  }
  if (keepUpright) {
    labels.push('Keep Upright');
    detailParts.push(`Keep Upright (+₭ ${keepUprightFeeLak.toLocaleString()})`);
  }

  return {
    isFragile,
    keepUpright,
    fragileFeeLak,
    keepUprightFeeLak,
    totalHandlingFeeLak,
    labels,
    labelText: labels.join(' & '),
    detailText: detailParts.join(' • '),
  };
}

export function getParcelVehicleBadge(vehicleType?: string): string {
  const normalized = String(vehicleType || '').toUpperCase();
  if (normalized === 'BIKE' || normalized === 'MOTO') return 'BIKE';
  return 'CAR';
}
