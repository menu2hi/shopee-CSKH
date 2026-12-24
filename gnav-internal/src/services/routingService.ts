import {
  LatLngPoint,
  ManeuverDirection,
  RouteResult,
  RouteStep,
  SpeedCameraPOI,
  TravelMode,
} from '../types/navigation';

export interface PlaceSearchResult {
  id: string;
  title: string;
  subtitle: string;
  location: LatLngPoint;
}

const EARTH_RADIUS_M = 6371000;

export function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters < 1000) {
    const rounded = meters < 50 ? Math.round(meters / 5) * 5 : Math.round(meters / 10) * 10;
    return `${Math.max(5, rounded)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatEtaTime(durationSeconds: number): string {
  const target = new Date(Date.now() + Math.max(0, durationSeconds) * 1000);
  const hh = String(target.getHours()).padStart(2, '0');
  const mm = String(target.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function directionArrowEmoji(dir: ManeuverDirection): string {
  switch (dir) {
    case 'left':
    case 'sharp_left':
      return '⬅️';
    case 'slight_left':
      return '↖️';
    case 'right':
    case 'sharp_right':
      return '➡️';
    case 'slight_right':
      return '↗️';
    case 'uturn':
      return '↩️';
    case 'roundabout':
      return '🔄';
    case 'arrive':
      return '🏁';
    case 'straight':
    default:
      return '⬆️';
  }
}

export function directionLabelVi(dir: ManeuverDirection): string {
  switch (dir) {
    case 'left':
      return 'Rẽ trái';
    case 'slight_left':
      return 'Chếch sang trái';
    case 'sharp_left':
      return 'Rẽ ngoặt sang trái';
    case 'right':
      return 'Rẽ phải';
    case 'slight_right':
      return 'Chếch sang phải';
    case 'sharp_right':
      return 'Rẽ ngoặt sang phải';
    case 'uturn':
      return 'Quay đầu';
    case 'roundabout':
      return 'Vào vòng xuyến';
    case 'arrive':
      return 'Đã đến điểm đích';
    case 'straight':
    default:
      return 'Đi thẳng';
  }
}

function decodePolyline(encoded: string): LatLngPoint[] {
  const points: LatLngPoint[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b = 0;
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

    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

function mapOsrmManeuver(type?: string, modifier?: string): ManeuverDirection {
  if (type === 'arrive') return 'arrive';
  if (type === 'roundabout' || type === 'rotary') return 'roundabout';
  if (modifier === 'uturn') return 'uturn';
  if (modifier === 'sharp left') return 'sharp_left';
  if (modifier === 'left') return 'left';
  if (modifier === 'slight left') return 'slight_left';
  if (modifier === 'sharp right') return 'sharp_right';
  if (modifier === 'right') return 'right';
  if (modifier === 'slight right') return 'slight_right';
  return 'straight';
}

function mapGoogleManeuver(maneuver?: string): ManeuverDirection {
  if (!maneuver) return 'straight';
  if (maneuver.includes('uturn')) return 'uturn';
  if (maneuver.includes('roundabout')) return 'roundabout';
  if (maneuver === 'turn-sharp-left') return 'sharp_left';
  if (maneuver === 'turn-slight-left' || maneuver === 'ramp-left' || maneuver === 'fork-left') {
    return 'slight_left';
  }
  if (maneuver.includes('left')) return 'left';
  if (maneuver === 'turn-sharp-right') return 'sharp_right';
  if (maneuver === 'turn-slight-right' || maneuver === 'ramp-right' || maneuver === 'fork-right') {
    return 'slight_right';
  }
  if (maneuver.includes('right')) return 'right';
  return 'straight';
}

export async function searchPlaces(
  query: string,
  mapProvider: 'osm' | 'google',
  googleApiKey?: string
): Promise<PlaceSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  if (mapProvider === 'google' && googleApiKey?.trim()) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        trimmed
      )}&region=vn&language=vi&key=${encodeURIComponent(googleApiKey.trim())}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.status === 'OK' && Array.isArray(data.results)) {
        return data.results.slice(0, 6).map((item: any, idx: number) => ({
          id: item.place_id || `g-${idx}`,
          title: item.address_components?.[0]?.long_name || trimmed,
          subtitle: item.formatted_address || '',
          location: {
            latitude: item.geometry.location.lat,
            longitude: item.geometry.location.lng,
          },
        }));
      }
    } catch (err) {
      console.warn('Google Geocoding lỗi, chuyển sang OSM Nominatim:', err);
    }
  }

  const osmUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
    trimmed
  )}&format=json&addressdetails=1&limit=6&countrycodes=vn&accept-language=vi`;
  const res = await fetch(osmUrl, {
    headers: {
      'User-Agent': 'GNavInternalApp/1.0 (internal-mobile-navigation)',
    },
  });
  const list = await res.json();
  if (!Array.isArray(list)) return [];

  return list.map((item: any) => {
    const parts = String(item.display_name || '').split(',');
    return {
      id: String(item.place_id),
      title: parts[0]?.trim() || trimmed,
      subtitle: parts.slice(1, 4).join(',').trim(),
      location: {
        latitude: parseFloat(item.lat),
        longitude: parseFloat(item.lon),
      },
    };
  });
}

export async function calculateRoute(
  origin: LatLngPoint,
  destination: LatLngPoint,
  destinationName: string,
  mode: TravelMode,
  mapProvider: 'osm' | 'google',
  googleApiKey?: string
): Promise<RouteResult> {
  if (mapProvider === 'google' && googleApiKey?.trim()) {
    try {
      const gMode = mode === 'walk' ? 'walking' : 'driving';
      const avoid = mode === 'motorbike' ? '&avoid=highways' : '';
      const gUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&mode=${gMode}${avoid}&language=vi&region=vn&key=${encodeURIComponent(
        googleApiKey.trim()
      )}`;
      const res = await fetch(gUrl);
      const data = await res.json();
      if (data.status === 'OK' && data.routes?.length > 0) {
        const route = data.routes[0];
        const leg = route.legs[0];
        const overview = decodePolyline(route.overview_polyline.points);
        const steps: RouteStep[] = leg.steps.map((s: any, idx: number) => {
          const cleanText = String(s.html_instructions || '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          const dir = mapGoogleManeuver(s.maneuver);
          const stepPoly = s.polyline?.points ? decodePolyline(s.polyline.points) : [];
          return {
            index: idx,
            instruction: cleanText || directionLabelVi(dir),
            streetName: cleanText || destinationName,
            distanceMeters: s.distance?.value || 0,
            durationSeconds: s.duration?.value || 0,
            direction: dir,
            maneuverLocation: {
              latitude: s.start_location.lat,
              longitude: s.start_location.lng,
            },
            polyline: stepPoly,
          };
        });

        steps.push({
          index: steps.length,
          instruction: `Đã đến ${destinationName}`,
          streetName: destinationName,
          distanceMeters: 0,
          durationSeconds: 0,
          direction: 'arrive',
          maneuverLocation: destination,
          polyline: [destination],
        });

        return {
          polyline: overview,
          steps,
          totalDistanceMeters: leg.distance?.value || 0,
          totalDurationSeconds: leg.duration?.value || 0,
          destinationName,
          destinationLocation: destination,
        };
      }
    } catch (err) {
      console.warn('Google Directions lỗi, fallback sang OSRM:', err);
    }
  }

  const profile = mode === 'walk' ? 'foot' : mode === 'motorbike' ? 'bike' : 'driving';
  const osrmBase =
    profile === 'driving'
      ? 'https://router.project-osrm.org/route/v1/driving'
      : profile === 'foot'
      ? 'https://routing.openstreetmap.de/routed-foot/route/v1/driving'
      : 'https://routing.openstreetmap.de/routed-bike/route/v1/driving';

  const coords = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  const url = `${osrmBase}/${coords}?overview=full&geometries=geojson&steps=true`;

  let res = await fetch(url);
  if (!res.ok) {
    res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`
    );
  }
  const data = await res.json();
  if (!data.routes || data.routes.length === 0) {
    throw new Error('Không tìm thấy đường đi phù hợp.');
  }

  const route = data.routes[0];
  const polyline: LatLngPoint[] = route.geometry.coordinates.map((c: [number, number]) => ({
    latitude: c[1],
    longitude: c[0],
  }));

  const rawSteps = route.legs?.[0]?.steps || [];
  const steps: RouteStep[] = rawSteps.map((s: any, idx: number) => {
    const dir = mapOsrmManeuver(s.maneuver?.type, s.maneuver?.modifier);
    const street = s.name && s.name.trim().length > 0 ? s.name.trim() : 'đường phía trước';
    const actionLabel = directionLabelVi(dir);
    const instruction =
      dir === 'arrive' ? `Đã tới ${destinationName}` : `${actionLabel} vào ${street}`;
    const stepCoords: LatLngPoint[] = (s.geometry?.coordinates || []).map(
      (c: [number, number]) => ({
        latitude: c[1],
        longitude: c[0],
      })
    );
    return {
      index: idx,
      instruction,
      streetName: dir === 'arrive' ? destinationName : street,
      distanceMeters: Math.round(s.distance || 0),
      durationSeconds: Math.round(s.duration || 0),
      direction: dir,
      maneuverLocation: {
        latitude: s.maneuver?.location?.[1] ?? origin.latitude,
        longitude: s.maneuver?.location?.[0] ?? origin.longitude,
      },
      polyline: stepCoords,
    };
  });

  return {
    polyline,
    steps,
    totalDistanceMeters: Math.round(route.distance || 0),
    totalDurationSeconds: Math.round(route.duration || 0),
    destinationName,
    destinationLocation: destination,
  };
}

export async function fetchSpeedLimitsAndCameras(
  polyline: LatLngPoint[]
): Promise<SpeedCameraPOI[]> {
  if (polyline.length === 0) return [];
  let minLat = polyline[0].latitude;
  let maxLat = polyline[0].latitude;
  let minLng = polyline[0].longitude;
  let maxLng = polyline[0].longitude;

  for (const pt of polyline) {
    if (pt.latitude < minLat) minLat = pt.latitude;
    if (pt.latitude > maxLat) maxLat = pt.latitude;
    if (pt.longitude < minLng) minLng = pt.longitude;
    if (pt.longitude > maxLng) maxLng = pt.longitude;
  }

  // Giới hạn kích thước bounding box để truy vấn nhanh
  if (maxLat - minLat > 0.35 || maxLng - minLng > 0.35) {
    maxLat = minLat + 0.35;
    maxLng = minLng + 0.35;
  }

  const pad = 0.008;
  const bbox = `${(minLat - pad).toFixed(4)},${(minLng - pad).toFixed(4)},${(
    maxLat + pad
  ).toFixed(4)},${(maxLng + pad).toFixed(4)}`;

  const query = `[out:json][timeout:8];(node["highway"="speed_camera"](${bbox});way["maxspeed"](${bbox}););out center 80;`;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });
    if (!res.ok) return [];
    const json = await res.json();
    const pois: SpeedCameraPOI[] = [];

    for (const el of json.elements || []) {
      if (el.type === 'node' && el.tags?.highway === 'speed_camera') {
        const parsedSpeed = parseInt(String(el.tags?.maxspeed || ''), 10);
        pois.push({
          id: `cam-${el.id}`,
          type: 'camera',
          lat: el.lat,
          lng: el.lon,
          maxSpeedKmh: Number.isFinite(parsedSpeed) ? parsedSpeed : undefined,
          label: el.tags?.name || 'Camera giám sát',
        });
      } else if (el.type === 'way' && el.center && el.tags?.maxspeed) {
        const parsedSpeed = parseInt(String(el.tags.maxspeed), 10);
        if (Number.isFinite(parsedSpeed) && parsedSpeed > 0) {
          pois.push({
            id: `spd-${el.id}`,
            type: 'maxspeed',
            lat: el.center.lat,
            lng: el.center.lon,
            maxSpeedKmh: parsedSpeed,
            label: el.tags?.name,
          });
        }
      }
    }
    return pois;
  } catch {
    return [];
  }
}

export function minDistanceToPolylineMeters(point: LatLngPoint, polyline: LatLngPoint[]): number {
  if (polyline.length === 0) return 0;
  let minD = Infinity;
  for (let i = 0; i < polyline.length; i++) {
    const d = haversineMeters(point, polyline[i]);
    if (d < minD) minD = d;
  }
  return minD;
}
