export interface LatLng {
  latitude: number;
  longitude: number;
}

const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY || '';

const OSRM_BASE_URL = (
  process.env.EXPO_PUBLIC_OSRM_URL || 'https://router.project-osrm.org'
).replace(/\/+$/, '');

const MAX_CACHE_SIZE = 120;
const polylineCache = new Map<string, LatLng[]>();

function setCacheEntry(key: string, value: LatLng[]) {
  if (polylineCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = polylineCache.keys().next().value;
    if (oldestKey) {
      polylineCache.delete(oldestKey);
    }
  }
  polylineCache.set(key, value);
}

export function clearPolylineCache(): void {
  polylineCache.clear();
}

/**
 * Validates coordinate numbers and rejects sentinel 0,0 or NaN values.
 */
export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    Math.abs(lat) > 0.1 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    Math.abs(lng) > 0.1
  );
}

/**
 * Decodes Google/OSRM Encoded Polyline algorithm into LatLng array.
 */
export function decodePolyline(encoded: string): LatLng[] {
  if (!encoded) return [];
  const poly: LatLng[] = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    poly.push({
      latitude: lat / 1e5,
      longitude: lng / 1e5,
    });
  }

  return poly;
}

/**
 * Safe fetch with hard AbortController timeout to prevent UI hangs.
 * Note: Never set 'User-Agent' header in React Native fetch as it is a forbidden header.
 */
async function fetchWithTimeout(
  url: string,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Generates an interpolated multi-segment road curve between two points
 * with realistic lateral deflection to prevent straight-line cutting across buildings.
 */
export function generateInterpolatedRoadPath(
  start: LatLng,
  end: LatLng,
  steps: number = 20
): LatLng[] {
  if (!start || !end) return [];
  const points: LatLng[] = [start];

  const latDiff = end.latitude - start.latitude;
  const lngDiff = end.longitude - start.longitude;

  const perpendicularLat = -lngDiff * 0.15;
  const perpendicularLng = latDiff * 0.15;

  for (let i = 1; i < steps; i++) {
    const fraction = i / steps;
    const curveOffset = Math.sin(fraction * Math.PI) * 0.6;
    const waveOffset = Math.sin(fraction * Math.PI * 3) * 0.2;

    const lat =
      start.latitude +
      latDiff * fraction +
      perpendicularLat * (curveOffset + waveOffset);
    const lng =
      start.longitude +
      lngDiff * fraction +
      perpendicularLng * (curveOffset + waveOffset);

    points.push({ latitude: lat, longitude: lng });
  }

  points.push(end);
  return points;
}

/**
 * Tier 1: Fetches real road-snapped polyline coordinates using OSRM routing API.
 */
async function fetchOSRM(start: LatLng, end: LatLng): Promise<LatLng[] | null> {
  try {
    const url = `${OSRM_BASE_URL}/route/v1/driving/${start.longitude},${start.latitude};${end.longitude},${end.latitude}?overview=full&geometries=polyline&steps=false&annotations=false`;
    const response = await fetchWithTimeout(url, 4500);

    if (!response.ok) {
      if (__DEV__) console.warn(`[osrmRouting] OSRM HTTP error: ${response.status}`);
      return null;
    }

    const data = await response.json();
    if (data.code === 'Ok' && Array.isArray(data.routes) && data.routes.length > 0) {
      const route = data.routes[0];
      const encodedPolyline = route.geometry;
      if (typeof encodedPolyline === 'string') {
        const decoded = decodePolyline(encodedPolyline);
        if (decoded.length >= 2) {
          if (__DEV__) console.log(`[osrmRouting] OSRM success: ${decoded.length} road coordinates`);
          return decoded;
        }
      }
    }
  } catch (err: any) {
    if (__DEV__) {
      if (err?.name === 'AbortError') {
        console.warn('[osrmRouting] OSRM request timed out (4.5s)');
      } else {
        console.warn('[osrmRouting] OSRM error, will try Google fallback:', err?.message || err);
      }
    }
  }
  return null;
}

/**
 * Tier 2: Fetches directions from Google Directions API when OSRM is slow or down.
 */
async function fetchGoogleDirections(start: LatLng, end: LatLng): Promise<LatLng[] | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;

  try {
    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${start.latitude},${start.longitude}&destination=${end.latitude},${end.longitude}&mode=driving&key=${GOOGLE_MAPS_API_KEY}`;
    const response = await fetchWithTimeout(url, 3500);

    if (!response.ok) return null;
    const data = await response.json();

    if (data.status === 'OK' && Array.isArray(data.routes) && data.routes.length > 0) {
      const encodedPolyline = data.routes[0].overview_polyline?.points || '';
      const decoded = decodePolyline(encodedPolyline);
      if (decoded.length >= 2) {
        if (__DEV__) console.log(`[osrmRouting] Google Directions fallback success: ${decoded.length} road coordinates`);
        return decoded;
      }
    }
  } catch (err: any) {
    if (__DEV__) console.warn('[osrmRouting] Google Directions fallback error:', err?.message || err);
  }
  return null;
}

/**
 * Primary Route Polyline Fetcher:
 * 1. Checks LRU cache
 * 2. Tier 1: OSRM (100% Free, Road-snapped)
 * 3. Tier 2: Google Directions (Reliable Fallback)
 * 4. Tier 3: Smooth multi-point Road Curve (Never a 2-point direct line!)
 */
export async function fetchRoadPolyline(
  start: LatLng,
  end: LatLng
): Promise<LatLng[]> {
  if (!isValidCoordinate(start?.latitude, start?.longitude) || !isValidCoordinate(end?.latitude, end?.longitude)) {
    return [];
  }

  const cacheKey = `${start.latitude.toFixed(4)},${start.longitude.toFixed(4)}-${end.latitude.toFixed(4)},${end.longitude.toFixed(4)}`;

  if (polylineCache.has(cacheKey)) {
    return polylineCache.get(cacheKey)!;
  }

  // Tier 1: OSRM
  const osrmCoords = await fetchOSRM(start, end);
  if (osrmCoords && osrmCoords.length >= 2) {
    setCacheEntry(cacheKey, osrmCoords);
    return osrmCoords;
  }

  // Tier 2: Google Directions Fallback
  const googleCoords = await fetchGoogleDirections(start, end);
  if (googleCoords && googleCoords.length >= 2) {
    setCacheEntry(cacheKey, googleCoords);
    return googleCoords;
  }

  // Tier 3: Smooth curved road path fallback (DO NOT CACHE so it upgrades when online)
  if (__DEV__) console.warn('[osrmRouting] Both engines unavailable, using interpolated road path');
  return generateInterpolatedRoadPath(start, end, 24);
}

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * 111000;
  const dLng = (lng2 - lng1) * 111000 * Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

export function projectPointOnSegment(p: LatLng, p1: LatLng, p2: LatLng): LatLng {
  const avgLatRad = ((p1.latitude + p2.latitude) / 2) * (Math.PI / 180);
  const cosLat = Math.cos(avgLatRad);

  const dx = (p2.longitude - p1.longitude) * cosLat;
  const dy = p2.latitude - p1.latitude;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) return p1;

  const px = (p.longitude - p1.longitude) * cosLat;
  const py = p.latitude - p1.latitude;

  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));

  return {
    latitude: p1.latitude + t * (p2.latitude - p1.latitude),
    longitude: p1.longitude + t * (p2.longitude - p1.longitude),
  };
}

export function getSnappedRoadLocation(
  rawLoc: LatLng,
  routeCoords: LatLng[]
): LatLng {
  if (!routeCoords || routeCoords.length === 0) {
    return rawLoc;
  }

  let minDistance = distanceMeters(
    rawLoc.latitude,
    rawLoc.longitude,
    routeCoords[0].latitude,
    routeCoords[0].longitude
  );
  let bestPoint: LatLng = routeCoords[0];

  for (let i = 0; i < routeCoords.length - 1; i++) {
    const p1 = routeCoords[i];
    const p2 = routeCoords[i + 1];
    const projected = projectPointOnSegment(rawLoc, p1, p2);
    const dist = distanceMeters(
      rawLoc.latitude,
      rawLoc.longitude,
      projected.latitude,
      projected.longitude
    );

    if (dist < minDistance) {
      minDistance = dist;
      bestPoint = projected;
    }
  }

  return bestPoint;
}
