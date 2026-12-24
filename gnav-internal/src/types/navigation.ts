export type WristMode = 'normal' | 'left' | 'right';
export type BrightnessMode = 'watch' | 'auto' | 'manual';
export type MapDetailMode = 'sharp' | 'standard';
export type MapZoomMode = 'near' | 'medium' | 'far';
export type FontSizeMode = 'default' | 'large';
export type TravelMode = 'motorbike' | 'car' | 'walk';
export type ManeuverDirection =
  | 'straight'
  | 'left'
  | 'slight_left'
  | 'sharp_left'
  | 'right'
  | 'slight_right'
  | 'sharp_right'
  | 'uturn'
  | 'roundabout'
  | 'arrive';

export interface WatchDisplaySettings {
  // Bản đồ
  mapDetail: MapDetailMode;
  mapZoom: MapZoomMode;
  // Cỡ & vị trí
  fontSize: FontSizeMode;
  // Thông tin
  showCurrentTime: boolean;
  showEtaAndDistance: boolean;
  // Tốc độ & Biển báo
  showSpeedAndLimit: boolean;
  showCameraAlert: boolean;
  vibrateOnOverspeed: boolean;
  overspeedThresholdKmh: number; // mặc định 3 km/h
  warnResidentialArea: boolean; // Khu đông dân cư
  warnNoTurnUturn: boolean; // Cấm rẽ, cấm quay đầu
  warnNoStraightEntry: boolean; // Cấm đi thẳng, cấm vào
  gpsSpeedOffsetKmh: number; // Hiệu chỉnh tốc độ GPS (+/- km/h)
  // Độ sáng
  brightnessMode: BrightnessMode;
  manualBrightnessPercent: number; // mặc định 70
  // Rung
  vibrateOnTurn: boolean;
  turnWarnDistanceMeters: 50 | 100 | 200 | 300 | 500;
  leftTurnPulses: 1 | 2 | 3;
  rightTurnPulses: 1 | 2 | 3;
  atTurnPulses: 1 | 2 | 3;
  vibrateOnCamera: boolean;
  cameraWarnDistanceMeters: 100 | 200 | 300 | 500;
  // Tay đeo
  wristMode: WristMode;
  // Công tắc tiết kiệm pin & HUD
  batterySaver: boolean;
  raiseToWakeNav: boolean;
  hudWhenIdle: boolean;
}

export interface WatchConnectionInfo {
  deviceName: string;
  modelCode: string;
  macAddress: string;
  did: string;
  authKey: string;
  firmwareVersion: string;
  connectionMode: 'mifitness_notification' | 'wearablelog_ble' | 'vela_map_rpk';
  velaMapEnabled: boolean;
  velaRelayUrl: string;
  velaPinCode: string;
  miFitnessNotifFallback: boolean;
  connected: boolean;
  lastSyncedAt: string | null;
}

export interface AppPreferences {
  voiceEnabled: boolean;
  voiceRate: number;
  mapProvider: 'osm' | 'google';
  googleMapsApiKey: string;
  savedPlaces: SavedPlace[];
}

export interface SavedPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface LatLngPoint {
  latitude: number;
  longitude: number;
}

export interface RouteStep {
  index: number;
  instruction: string;
  streetName: string;
  distanceMeters: number;
  durationSeconds: number;
  direction: ManeuverDirection;
  maneuverLocation: LatLngPoint;
  polyline: LatLngPoint[];
}

export interface RouteResult {
  polyline: LatLngPoint[];
  steps: RouteStep[];
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  destinationName: string;
  destinationLocation: LatLngPoint;
}

export interface SpeedCameraPOI {
  id: string;
  type: 'camera' | 'maxspeed';
  lat: number;
  lng: number;
  maxSpeedKmh?: number;
  label?: string;
}

export interface LiveNavTelemetry {
  isNavigating: boolean;
  direction: ManeuverDirection;
  distanceToNextTurnMeters: number;
  nextStreetName: string;
  currentSpeedKmh: number;
  speedLimitKmh: number | null;
  nearestCameraMeters: number | null;
  remainingDistanceMeters: number;
  etaText: string;
}

export const DEFAULT_WATCH_SETTINGS: WatchDisplaySettings = {
  mapDetail: 'sharp',
  mapZoom: 'near',
  fontSize: 'default',
  showCurrentTime: true,
  showEtaAndDistance: false,
  showSpeedAndLimit: true,
  showCameraAlert: true,
  vibrateOnOverspeed: true,
  overspeedThresholdKmh: 3,
  warnResidentialArea: false,
  warnNoTurnUturn: false,
  warnNoStraightEntry: false,
  gpsSpeedOffsetKmh: 0,
  brightnessMode: 'watch',
  manualBrightnessPercent: 70,
  vibrateOnTurn: true,
  turnWarnDistanceMeters: 200,
  leftTurnPulses: 1,
  rightTurnPulses: 1,
  atTurnPulses: 2,
  vibrateOnCamera: true,
  cameraWarnDistanceMeters: 500,
  wristMode: 'normal',
  batterySaver: false,
  raiseToWakeNav: false,
  hudWhenIdle: false,
};

export const DEFAULT_WATCH_CONNECTION: WatchConnectionInfo = {
  deviceName: 'Xiaomi Smart Band 9',
  modelCode: 'xiaomi.watch.n66',
  macAddress: '',
  did: '',
  authKey: '',
  firmwareVersion: 'Gnavi 222',
  connectionMode: 'vela_map_rpk',
  velaMapEnabled: true,
  velaRelayUrl: 'http://10.10.46.32:18990',
  velaPinCode: '8899',
  miFitnessNotifFallback: true,
  connected: true,
  lastSyncedAt: null,
};

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  voiceEnabled: true,
  voiceRate: 1.0,
  mapProvider: 'osm',
  googleMapsApiKey: '',
  savedPlaces: [
    {
      id: 'ben-thanh',
      name: 'Chợ Bến Thành',
      address: 'Lê Lợi, Phường Bến Thành, Quận 1, TP.HCM',
      lat: 10.7725,
      lng: 106.698,
    },
    {
      id: 'ho-guom',
      name: 'Hồ Hoàn Kiếm',
      address: 'Đinh Tiên Hoàng, Hoàn Kiếm, Hà Nội',
      lat: 21.0285,
      lng: 105.8542,
    },
  ],
};
