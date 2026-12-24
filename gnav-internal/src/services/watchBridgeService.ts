import { Platform, Vibration } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import JSZip from 'jszip';
import {
  LiveNavTelemetry,
  ManeuverDirection,
  WatchDisplaySettings,
} from '../types/navigation';
import { directionArrowEmoji, directionLabelVi, formatDistance } from './routingService';

const NAV_CHANNEL_ID = 'gnav-watch-alert';
let channelInitialized = false;
let lastWatchSignature = '';
let lastWatchPushMs = 0;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function initWatchNotifications(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (Platform.OS === 'android' && !channelInitialized) {
    await Notifications.setNotificationChannelAsync(NAV_CHANNEL_ID, {
      name: 'Chỉ đường đồng hồ GNav',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 220, 120, 220],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: true,
    });
    channelInitialized = true;
  }

  return finalStatus === 'granted';
}

export async function triggerPulseVibration(pulses: 1 | 2 | 3): Promise<void> {
  if (Platform.OS === 'android') {
    const pattern: number[] = [0];
    for (let i = 0; i < pulses; i++) {
      pattern.push(200);
      if (i < pulses - 1) pattern.push(140);
    }
    Vibration.vibrate(pattern);
    return;
  }

  for (let i = 0; i < pulses; i++) {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    if (i < pulses - 1) {
      await new Promise((r) => setTimeout(r, 260));
    }
  }
}

export function getPulsesForDirection(
  dir: ManeuverDirection,
  settings: WatchDisplaySettings,
  isAtTurnPoint: boolean
): 1 | 2 | 3 {
  if (isAtTurnPoint) return settings.atTurnPulses;
  if (dir === 'left' || dir === 'slight_left' || dir === 'sharp_left' || dir === 'uturn') {
    return settings.leftTurnPulses;
  }
  if (dir === 'right' || dir === 'slight_right' || dir === 'sharp_right') {
    return settings.rightTurnPulses;
  }
  return 1;
}

export async function pushNavigationToWatch(
  telemetry: LiveNavTelemetry,
  settings: WatchDisplaySettings,
  options?: { force?: boolean; customAlert?: string }
): Promise<void> {
  const now = Date.now();
  const dist = telemetry.distanceToNextTurnMeters;
  const inTurnZone = dist <= settings.turnWarnDistanceMeters;
  const inCameraZone =
    settings.showCameraAlert &&
    telemetry.nearestCameraMeters !== null &&
    telemetry.nearestCameraMeters <= settings.cameraWarnDistanceMeters;
  const isOverspeed =
    settings.showSpeedAndLimit &&
    telemetry.speedLimitKmh !== null &&
    telemetry.currentSpeedKmh > telemetry.speedLimitKmh + settings.overspeedThresholdKmh;

  // Tiết kiệm pin: Khi còn xa chỗ rẽ và không có cảnh báo tốc độ/camera, không đẩy thông báo liên tục
  if (
    !options?.force &&
    settings.batterySaver &&
    !inTurnZone &&
    !inCameraZone &&
    !isOverspeed
  ) {
    return;
  }

  const arrow = directionArrowEmoji(telemetry.direction);
  const distBucket =
    dist <= 40 ? 'NOW' : dist <= settings.turnWarnDistanceMeters ? 'SOON' : `${Math.round(dist / 250)}`;
  const signature = `${telemetry.direction}-${ telemetry.nextStreetName }-${distBucket}-${isOverspeed}-${inCameraZone}-${options?.customAlert || ''}`;

  if (!options?.force && signature === lastWatchSignature && now - lastWatchPushMs < 9000) {
    return;
  }

  lastWatchSignature = signature;
  lastWatchPushMs = now;

  const title = options?.customAlert
    ? options.customAlert
    : `${arrow} ${formatDistance(dist)} • ${telemetry.nextStreetName}`;

  const bodyParts: string[] = [directionLabelVi(telemetry.direction)];
  if (settings.showSpeedAndLimit) {
    const limitPart = telemetry.speedLimitKmh ? `/${telemetry.speedLimitKmh}` : '';
    bodyParts.push(`${telemetry.currentSpeedKmh}${limitPart} km/h`);
  }
  if (inCameraZone && telemetry.nearestCameraMeters !== null) {
    bodyParts.push(`📷 Cam ${formatDistance(telemetry.nearestCameraMeters)}`);
  }
  if (settings.showEtaAndDistance && telemetry.etaText) {
    bodyParts.push(`ETA ${telemetry.etaText} (${formatDistance(telemetry.remainingDistanceMeters)})`);
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body: bodyParts.join(' · '),
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: null,
  });

  if (settings.vibrateOnTurn && inTurnZone) {
    const pulses = getPulsesForDirection(telemetry.direction, settings, dist <= 35);
    await triggerPulseVibration(pulses);
  } else if (settings.vibrateOnOverspeed && isOverspeed) {
    await triggerPulseVibration(3);
  } else if (settings.vibrateOnCamera && inCameraZone) {
    await triggerPulseVibration(2);
  }
}

export async function runWatchVibrationDemo(settings: WatchDisplaySettings): Promise<void> {
  await initWatchNotifications();

  // 1. Rẽ trái
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `⬅️ Rung thử: Rẽ trái (${settings.leftTurnPulses} nhịp)`,
      body: '120 m · Lê Thánh Tôn',
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: null,
  });
  await triggerPulseVibration(settings.leftTurnPulses);
  await new Promise((r) => setTimeout(r, 1300));

  // 2. Rẽ phải
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `➡️ Rung thử: Rẽ phải (${settings.rightTurnPulses} nhịp)`,
      body: '80 m · Nguyễn Huệ',
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: null,
  });
  await triggerPulseVibration(settings.rightTurnPulses);
  await new Promise((r) => setTimeout(r, 1300));

  // 3. Tại điểm rẽ
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `↩️ Rung thử: Tại điểm rẽ (${settings.atTurnPulses} nhịp)`,
      body: 'Rẽ ngay bây giờ!',
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: null,
  });
  await triggerPulseVibration(settings.atTurnPulses);
}

export interface ParsedWearableLogResult {
  deviceName: string;
  modelCode: string;
  macAddress: string;
  did: string;
  authKey: string;
  matchedFiles: number;
}

const KNOWN_XIAOMI_MODELS: Record<string, string> = {
  'xiaomi.watch.n66': 'Xiaomi Smart Band 9',
  'xiaomi.watch.n66nfc': 'Xiaomi Smart Band 9 NFC',
  'xiaomi.watch.n67': 'Xiaomi Smart Band 9 Pro',
  'xiaomi.watch.m66': 'Xiaomi Smart Band 8',
  'xiaomi.watch.m67': 'Xiaomi Smart Band 8 Pro',
  'xiaomi.watch.n65': 'Redmi Watch 4',
  'xiaomi.watch.o65': 'Redmi Watch 5',
};

export async function pickAndParseMiFitnessLogZip(): Promise<ParsedWearableLogResult | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/x-zip-compressed', '*/*'],
    copyToCacheDirectory: true,
  });

  if (picked.canceled || !picked.assets || picked.assets.length === 0) {
    return null;
  }

  const asset = picked.assets[0];
  let macAddress = '';
  let authKey = '';
  let modelCode = '';
  let did = '';
  let matchedFiles = 0;

  const extractFromText = (text: string) => {
    if (!text) return;
    matchedFiles++;
    if (!macAddress) {
      const macMatch = text.match(
        /(?:mac|address|bleMac)["'=:\s]+([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5})/i
      );
      if (macMatch) macAddress = macMatch[1].toUpperCase();
    }
    if (!authKey) {
      const tokenMatch =
        text.match(/(?:token|authKey|encryptKey|secret)["'=:\s]+([0-9A-Fa-f]{24,32})/i) ||
        text.match(/\b([0-9a-fA-F]{32})\b/);
      if (tokenMatch) authKey = tokenMatch[1].toLowerCase();
    }
    if (!modelCode) {
      const modelMatch = text.match(/(xiaomi\.watch\.[a-z0-9_]+|hmpace\.watch\.[a-z0-9_]+)/i);
      if (modelMatch) modelCode = modelMatch[1].toLowerCase();
    }
    if (!did) {
      const didMatch = text.match(/(?:did|deviceId)["'=:\s]+([0-9]{6,16})/i);
      if (didMatch) did = didMatch[1];
    }
  };

  if (asset.name?.toLowerCase().endsWith('.log') || asset.name?.toLowerCase().endsWith('.txt')) {
    const rawText = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    extractFromText(rawText);
  } else {
    const base64Zip = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const zip = await JSZip.loadAsync(base64Zip, { base64: true });
    const fileNames = Object.keys(zip.files);
    for (const name of fileNames) {
      const entry = zip.files[name];
      if (entry.dir) continue;
      const text = await entry.async('string').catch(() => '');
      extractFromText(text);
    }
  }

  const deviceName =
    (modelCode && KNOWN_XIAOMI_MODELS[modelCode]) ||
    (modelCode ? `Xiaomi Wearable (${modelCode})` : 'Xiaomi Smart Band 9');

  return {
    deviceName,
    modelCode: modelCode || 'xiaomi.watch.n66',
    macAddress: macAddress || 'Chưa tìm thấy MAC trong file',
    did: did || 'N/A',
    authKey: authKey || 'Chưa tìm thấy AuthKey trong file',
    matchedFiles,
  };
}
