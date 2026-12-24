import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppPreferences,
  DEFAULT_APP_PREFERENCES,
  DEFAULT_WATCH_CONNECTION,
  DEFAULT_WATCH_SETTINGS,
  LiveNavTelemetry,
  WatchConnectionInfo,
  WatchDisplaySettings,
} from '../types/navigation';
import { buildVelaNavFrame, pushFrameToVelaWatch } from '../services/velaMapPayloadService';

const STORAGE_KEYS = {
  WATCH_SETTINGS: '@gnav_watch_settings_v1',
  WATCH_CONNECTION: '@gnav_watch_connection_v1',
  APP_PREFS: '@gnav_app_prefs_v1',
};

const DEMO_TELEMETRY: LiveNavTelemetry = {
  isNavigating: false,
  direction: 'left',
  distanceToNextTurnMeters: 120,
  nextStreetName: 'Lê Thánh Tôn',
  currentSpeedKmh: 34,
  speedLimitKmh: 50,
  nearestCameraMeters: 350,
  remainingDistanceMeters: 3200,
  etaText: '14:48',
};

interface AppContextValue {
  watchSettings: WatchDisplaySettings;
  watchConnection: WatchConnectionInfo;
  preferences: AppPreferences;
  telemetry: LiveNavTelemetry;
  updateWatchSettings: (patch: Partial<WatchDisplaySettings>) => void;
  resetWatchSettings: () => void;
  updateWatchConnection: (patch: Partial<WatchConnectionInfo>) => void;
  updatePreferences: (patch: Partial<AppPreferences>) => void;
  setTelemetry: React.Dispatch<React.SetStateAction<LiveNavTelemetry>>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [watchSettings, setWatchSettings] = useState<WatchDisplaySettings>(DEFAULT_WATCH_SETTINGS);
  const [watchConnection, setWatchConnection] =
    useState<WatchConnectionInfo>(DEFAULT_WATCH_CONNECTION);
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_APP_PREFERENCES);
  const [telemetry, setTelemetry] = useState<LiveNavTelemetry>(DEMO_TELEMETRY);

  useEffect(() => {
    (async () => {
      try {
        const [rawWatch, rawConn, rawPrefs] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.WATCH_SETTINGS),
          AsyncStorage.getItem(STORAGE_KEYS.WATCH_CONNECTION),
          AsyncStorage.getItem(STORAGE_KEYS.APP_PREFS),
        ]);
        if (rawWatch) {
          setWatchSettings({ ...DEFAULT_WATCH_SETTINGS, ...JSON.parse(rawWatch) });
        }
        if (rawConn) {
          setWatchConnection({ ...DEFAULT_WATCH_CONNECTION, ...JSON.parse(rawConn) });
        }
        if (rawPrefs) {
          setPreferences({ ...DEFAULT_APP_PREFERENCES, ...JSON.parse(rawPrefs) });
        }
      } catch (err) {
        console.warn('Không thể đọc cài đặt đã lưu:', err);
      }
    })();
  }, []);

  const updateWatchSettings = (patch: Partial<WatchDisplaySettings>) => {
    setWatchSettings((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEYS.WATCH_SETTINGS, JSON.stringify(next)).catch(() => {});
      // Đồng bộ trực tiếp giao diện mới (xoay cổ tay, ẩn/hiện giờ, độ sáng...) lên mặt đồng hồ Gnavi 222
      const syncFrame = buildVelaNavFrame({
        telemetry,
        settings: next,
      });
      pushFrameToVelaWatch(syncFrame, watchConnection, { force: true }).catch(() => {});
      return next;
    });
  };

  const resetWatchSettings = () => {
    setWatchSettings(DEFAULT_WATCH_SETTINGS);
    AsyncStorage.setItem(
      STORAGE_KEYS.WATCH_SETTINGS,
      JSON.stringify(DEFAULT_WATCH_SETTINGS)
    ).catch(() => {});
  };

  const updateWatchConnection = (patch: Partial<WatchConnectionInfo>) => {
    setWatchConnection((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEYS.WATCH_CONNECTION, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const updatePreferences = (patch: Partial<AppPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEYS.APP_PREFS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  return (
    <AppContext.Provider
      value={{
        watchSettings,
        watchConnection,
        preferences,
        telemetry,
        updateWatchSettings,
        resetWatchSettings,
        updateWatchConnection,
        updatePreferences,
        setTelemetry,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = (): AppContextValue => {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
};
