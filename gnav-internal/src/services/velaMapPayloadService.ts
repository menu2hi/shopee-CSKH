import {
  LatLngPoint,
  LiveNavTelemetry,
  ManeuverDirection,
  SpeedCameraPOI,
  WatchConnectionInfo,
  WatchDisplaySettings,
} from '../types/navigation';
import { formatDistance, haversineMeters } from './routingService';
import { sendViaXiaomiNativeInterconnect } from '../../modules/xiaomi-wear-bridge';

export interface VelaNavFrame {
  seq: number;
  nav: 0 | 1;
  dir: ManeuverDirection;
  dist: string;
  distM: number;
  st: string;
  spd: number;
  lim: number;
  cam: number | null;
  time: string;
  eta: string;
  wrist: 'normal' | 'left' | 'right';
  zoomM: number;
  pts: [number, number][];
  cams: [number, number][];
  cfg: {
    time: 0 | 1;
    eta: 0 | 1;
    spd: 0 | 1;
    cam: 0 | 1;
    briMode: 'watch' | 'auto' | 'manual';
    bri: number;
    saver: 0 | 1;
    font: 0 | 1;
    warnM: number;
  };
  vib: number;
}

let frameSeqCounter = 1;
let lastPushTimeMs = 0;
let lastVibTriggerKey = '';

function bearingRadians(from: LatLngPoint, to: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);
  const dLon = toRad(to.longitude - from.longitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return Math.atan2(y, x); // 0 = Bắc, +PI/2 = Đông
}

function projectToCarFrame(
  origin: LatLngPoint,
  target: LatLngPoint,
  headingRad: number
): [number, number] {
  const latRad = (origin.latitude * Math.PI) / 180;
  const northM = (target.latitude - origin.latitude) * 111132;
  const eastM = (target.longitude - origin.longitude) * 111320 * Math.cos(latRad);

  // Xoay ngược góc headingRad để hướng xe luôn là trục -Y (đi lên đỉnh mặt đồng hồ)
  const cosH = Math.cos(headingRad);
  const sinH = Math.sin(headingRad);
  const rightX = eastM * cosH - northM * sinH;
  const forwardM = eastM * sinH + northM * cosH;

  // Trên Canvas: Y âm là phía trước mặt đồng hồ, Y dương là phía sau lưng xe
  return [Math.round(rightX), Math.round(-forwardM)];
}

export function buildVelaNavFrame(params: {
  userLocation?: LatLngPoint;
  prevLocation?: LatLngPoint | null;
  polyline?: LatLngPoint[];
  pois?: SpeedCameraPOI[];
  telemetry: LiveNavTelemetry;
  settings: WatchDisplaySettings;
  forceVibrationPulses?: number;
}): VelaNavFrame {
  const {
    userLocation,
    prevLocation,
    polyline,
    pois,
    telemetry,
    settings,
    forceVibrationPulses,
  } = params;

  const zoomM =
    settings.mapZoom === 'near' ? 175 : settings.mapZoom === 'medium' ? 280 : 420;

  let localPts: [number, number][] = [];
  let localCams: [number, number][] = [];

  if (userLocation && polyline && polyline.length >= 2) {
    // Tìm điểm gần xe nhất trên polyline
    let nearestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < polyline.length; i++) {
      const d = haversineMeters(userLocation, polyline[i]);
      if (d < bestD) {
        bestD = d;
        nearestIdx = i;
      }
    }

    // Tính hướng xe (heading): ưu tiên vector di chuyển thực tế hoặc hướng đoạn polyline kế tiếp
    let headingRad = 0;
    if (prevLocation && haversineMeters(prevLocation, userLocation) > 3) {
      headingRad = bearingRadians(prevLocation, userLocation);
    } else if (nearestIdx < polyline.length - 1) {
      headingRad = bearingRadians(polyline[nearestIdx], polyline[nearestIdx + 1]);
    } else if (nearestIdx > 0) {
      headingRad = bearingRadians(polyline[nearestIdx - 1], polyline[nearestIdx]);
    }

    const startIdx = Math.max(0, nearestIdx - 3);
    const endIdx = Math.min(polyline.length - 1, nearestIdx + 32);
    const rawProjected: [number, number][] = [];

    for (let i = startIdx; i <= endIdx; i++) {
      const [rx, ry] = projectToCarFrame(userLocation, polyline[i], headingRad);
      if (Math.abs(rx) <= zoomM * 1.6 && ry <= 110 && ry >= -zoomM * 1.45) {
        if (
          rawProjected.length === 0 ||
          Math.hypot(
            rx - rawProjected[rawProjected.length - 1][0],
            ry - rawProjected[rawProjected.length - 1][1]
          ) >= 8
        ) {
          rawProjected.push([rx, ry]);
        }
      }
    }

    // Giới hạn tối đa 18 đỉnh để gói JSON luôn dưới 450 bytes
    if (rawProjected.length > 18) {
      const step = Math.ceil(rawProjected.length / 18);
      localPts = rawProjected.filter((_, idx) => idx % step === 0 || idx === rawProjected.length - 1);
    } else {
      localPts = rawProjected;
    }

    if (pois && pois.length > 0) {
      for (const p of pois) {
        if (p.type !== 'camera') continue;
        const d = haversineMeters(userLocation, { latitude: p.lat, longitude: p.lng });
        if (d <= zoomM * 1.3) {
          localCams.push(
            projectToCarFrame(userLocation, { latitude: p.lat, longitude: p.lng }, headingRad)
          );
          if (localCams.length >= 3) break;
        }
      }
    }
  }

  // Nếu chưa có GPS polyline thật (ví dụ đang bấm Test giao diện), tạo khúc rẽ mẫu khớp hướng rẽ
  if (localPts.length < 2) {
    const dM = Math.max(20, Math.min(zoomM, telemetry.distanceToNextTurnMeters || 120));
    const turnOffsetX =
      telemetry.direction.includes('right')
        ? 85
        : telemetry.direction.includes('left')
        ? -85
        : 0;
    localPts =
      turnOffsetX === 0
        ? [
            [0, 55],
            [0, -zoomM],
          ]
        : [
            [0, 55],
            [0, 0],
            [0, -dM],
            [turnOffsetX, -dM],
          ];
    if (telemetry.nearestCameraMeters) {
      localCams = [[0, -Math.min(zoomM - 20, 95)]];
    }
  }

  // Xác định số nhịp rung cần kích hoạt trên đồng hồ (chỉ kích 1 lần tại mỗi mốc)
  let vib = forceVibrationPulses ?? 0;
  if (vib === 0 && telemetry.isNavigating && settings.vibrateOnTurn) {
    const dist = telemetry.distanceToNextTurnMeters;
    const turnPulse =
      telemetry.direction.includes('right')
        ? settings.rightTurnPulses
        : settings.leftTurnPulses;

    if (dist <= 35) {
      const key = `at-${telemetry.nextStreetName}`;
      if (lastVibTriggerKey !== key) {
        lastVibTriggerKey = key;
        vib = settings.atTurnPulses;
      }
    } else if (dist <= settings.turnWarnDistanceMeters) {
      const key = `warn-${telemetry.nextStreetName}`;
      if (lastVibTriggerKey !== key) {
        lastVibTriggerKey = key;
        vib = turnPulse;
      }
    }
  }

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  return {
    seq: frameSeqCounter++,
    nav: telemetry.isNavigating ? 1 : 0,
    dir: telemetry.direction,
    dist: formatDistance(telemetry.distanceToNextTurnMeters),
    distM: Math.round(telemetry.distanceToNextTurnMeters),
    st: telemetry.nextStreetName || 'Lê Thánh Tôn',
    spd: Math.max(0, Math.round(telemetry.currentSpeedKmh + settings.gpsSpeedOffsetKmh)),
    lim: telemetry.speedLimitKmh ?? 50,
    cam: telemetry.nearestCameraMeters,
    time: `${hh}:${mm}`,
    eta: `${telemetry.etaText} · ${formatDistance(telemetry.remainingDistanceMeters)}`,
    wrist: settings.wristMode,
    zoomM,
    pts: localPts,
    cams: localCams,
    cfg: {
      time: settings.showCurrentTime ? 1 : 0,
      eta: settings.showEtaAndDistance ? 1 : 0,
      spd: settings.showSpeedAndLimit ? 1 : 0,
      cam: settings.showCameraAlert ? 1 : 0,
      briMode: settings.brightnessMode,
      bri: settings.manualBrightnessPercent,
      saver: settings.batterySaver ? 1 : 0,
      font: settings.fontSize === 'large' ? 1 : 0,
      warnM: settings.turnWarnDistanceMeters,
    },
    vib,
  };
}

export async function pushFrameToVelaWatch(
  frame: VelaNavFrame,
  connection: WatchConnectionInfo,
  options?: { force?: boolean }
): Promise<{ sentBle: boolean; sentRelay: boolean }> {
  const now = Date.now();
  if (!options?.force && now - lastPushTimeMs < 750) {
    return { sentBle: false, sentRelay: false };
  }
  lastPushTimeMs = now;

  const jsonBody = JSON.stringify(frame);
  let sentBle = false;
  let sentRelay = false;

  // 1. Gửi qua Native Xiaomi Wearable Interconnect BLE (nếu có trên Android APK)
  sentBle = await sendViaXiaomiNativeInterconnect(jsonBody);

  // 2. Gửi qua Vela Map Relay URL (@system.fetch trên Xiaomi Smart Band 9)
  if (connection.velaMapEnabled && connection.velaRelayUrl?.trim()) {
    const base = connection.velaRelayUrl.trim().replace(/\/+$/, '');
    const pin = (connection.velaPinCode || '8899').trim();
    try {
      const res = await fetch(`${base}/room/${encodeURIComponent(pin)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: jsonBody,
      });
      sentRelay = res.ok;
    } catch {
      sentRelay = false;
    }
  }

  return { sentBle, sentRelay };
}
