import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker, Polyline, UrlTile } from 'react-native-maps';
import * as Location from 'expo-location';
import { useKeepAwake } from 'expo-keep-awake';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppContext } from '../context/AppContext';
import {
  LatLngPoint,
  RouteResult,
  SpeedCameraPOI,
  TravelMode,
} from '../types/navigation';
import {
  calculateRoute,
  directionLabelVi,
  fetchSpeedLimitsAndCameras,
  formatDistance,
  formatEtaTime,
  haversineMeters,
  minDistanceToPolylineMeters,
  PlaceSearchResult,
  searchPlaces,
} from '../services/routingService';
import { speakVietnamese, stopSpeaking } from '../services/voiceService';
import {
  initWatchNotifications,
  pushNavigationToWatch,
} from '../services/watchBridgeService';
import {
  buildVelaNavFrame,
  pushFrameToVelaWatch,
} from '../services/velaMapPayloadService';
import { ManeuverIcon } from '../components/ManeuverIcon';
import { BandPreview } from '../components/BandPreview';

interface NavigationMapScreenProps {
  autoFocusSearch?: boolean;
  initialHudMode?: boolean;
  onClose: () => void;
}

const DEFAULT_CENTER: LatLngPoint = {
  latitude: 10.7769,
  longitude: 106.7009,
};

export const NavigationMapScreen: React.FC<NavigationMapScreenProps> = ({
  autoFocusSearch = false,
  initialHudMode = false,
  onClose,
}) => {
  useKeepAwake();

  const {
    watchSettings,
    watchConnection,
    preferences,
    updatePreferences,
    telemetry,
    setTelemetry,
  } = useAppContext();

  const mapRef = useRef<MapView | null>(null);
  const prevLocationRef = useRef<LatLngPoint | null>(null);
  const searchInputRef = useRef<TextInput | null>(null);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const simTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const announcedStepRef = useRef<string>('');
  const reroutingRef = useRef<boolean>(false);

  const [userLocation, setUserLocation] = useState<LatLngPoint>(DEFAULT_CENTER);
  const [rawGpsSpeedKmh, setRawGpsSpeedKmh] = useState<number>(0);
  const [query, setQuery] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [travelMode, setTravelMode] = useState<TravelMode>('motorbike');

  const [loadingRoute, setLoadingRoute] = useState<boolean>(false);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [pois, setPois] = useState<SpeedCameraPOI[]>([]);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);

  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [showWatchOverlay, setShowWatchOverlay] = useState<boolean>(initialHudMode);

  // Khởi tạo GPS liên tục
  useEffect(() => {
    let mounted = true;

    (async () => {
      await initWatchNotifications();
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Chưa có quyền GPS',
          'Hãy cấp quyền Vị trí để dẫn đường thực tế. Bạn vẫn có thể chạm lên bản đồ và bấm "Chạy thử" để kiểm tra đồng hồ & giọng nói.'
        );
        return;
      }

      const initial = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }).catch(() => null);

      if (mounted && initial) {
        const pt = {
          latitude: initial.coords.latitude,
          longitude: initial.coords.longitude,
        };
        setUserLocation(pt);
        mapRef.current?.animateToRegion(
          {
            ...pt,
            latitudeDelta: 0.015,
            longitudeDelta: 0.015,
          },
          600
        );
      }

      locationSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1000,
          distanceInterval: 3,
        },
        (loc) => {
          if (!mounted) return;
          const pt = {
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          };
          const spdMs = loc.coords.speed && loc.coords.speed > 0 ? loc.coords.speed : 0;
          const spdKmh = Math.round(spdMs * 3.6);
          setUserLocation(pt);
          setRawGpsSpeedKmh(spdKmh);
        }
      );
    })();

    if (autoFocusSearch) {
      setTimeout(() => searchInputRef.current?.focus(), 350);
    }

    return () => {
      mounted = false;
      locationSubRef.current?.remove();
      if (simTimerRef.current) clearInterval(simTimerRef.current);
      stopSpeaking();
    };
  }, []);

  // Tìm kiếm địa điểm có debounce
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchPlaces(
          trimmed,
          preferences.mapProvider,
          preferences.googleMapsApiKey
        );
        setResults(found);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [query, preferences.mapProvider, preferences.googleMapsApiKey]);

  const buildRouteToDestination = async (
    dest: LatLngPoint,
    destName: string,
    modeOverride?: TravelMode
  ) => {
    Keyboard.dismiss();
    setResults([]);
    setLoadingRoute(true);
    try {
      const activeMode = modeOverride || travelMode;
      const computed = await calculateRoute(
        userLocation,
        dest,
        destName,
        activeMode,
        preferences.mapProvider,
        preferences.googleMapsApiKey
      );
      setRoute(computed);
      setCurrentStepIdx(computed.steps.length > 1 ? 1 : 0);

      if (computed.polyline.length > 1) {
        mapRef.current?.fitToCoordinates(computed.polyline, {
          edgePadding: { top: 140, right: 50, bottom: 240, left: 50 },
          animated: true,
        });
      }

      // Truy vấn giới hạn tốc độ & camera dọc lộ trình
      fetchSpeedLimitsAndCameras(computed.polyline).then((foundPois) => {
        setPois(foundPois);
      });
    } catch (err: any) {
      Alert.alert('Lỗi tìm đường', err?.message || 'Không thể tính toán lộ trình lúc này.');
    } finally {
      setLoadingRoute(false);
    }
  };

  // Cập nhật Telemetry, giọng nói tiếng Việt và đẩy thông báo sang đồng hồ mỗi khi vị trí thay đổi
  useEffect(() => {
    const adjustedSpeed = Math.max(0, Math.round(rawGpsSpeedKmh + watchSettings.gpsSpeedOffsetKmh));

    // Tìm giới hạn tốc độ và camera gần nhất
    let nearestCam: number | null = null;
    let detectedLimit: number | null = null;
    let minLimitDist = 180; // trong bán kính 180m quanh đường đang chạy

    for (const p of pois) {
      const d = haversineMeters(userLocation, { latitude: p.lat, longitude: p.lng });
      if (p.type === 'camera' && d < 1200) {
        if (nearestCam === null || d < nearestCam) {
          nearestCam = Math.round(d);
        }
      }
      if (p.maxSpeedKmh && d < minLimitDist) {
        minLimitDist = d;
        detectedLimit = p.maxSpeedKmh;
      }
    }

    if (!isNavigating || !route) {
      setTelemetry((prev) => ({
        ...prev,
        isNavigating: false,
        currentSpeedKmh: adjustedSpeed,
        speedLimitKmh: detectedLimit ?? prev.speedLimitKmh ?? 50,
        nearestCameraMeters: nearestCam ?? prev.nearestCameraMeters,
      }));
      return;
    }

    const activeStep = route.steps[Math.min(currentStepIdx, route.steps.length - 1)];
    const distToManeuver = Math.round(haversineMeters(userLocation, activeStep.maneuverLocation));
    const distToDest = Math.round(haversineMeters(userLocation, route.destinationLocation));

    // Đã tới đích
    if (distToDest < 25 || (activeStep.direction === 'arrive' && distToManeuver < 30)) {
      if (preferences.voiceEnabled) {
        speakVietnamese(`Bạn đã đến ${route.destinationName}`, {
          rate: preferences.voiceRate,
          force: true,
        });
      }
      const arriveTelemetry = {
        isNavigating: false,
        direction: 'arrive' as const,
        distanceToNextTurnMeters: 0,
        nextStreetName: route.destinationName,
        currentSpeedKmh: adjustedSpeed,
        speedLimitKmh: detectedLimit ?? 50,
        nearestCameraMeters: nearestCam,
        remainingDistanceMeters: 0,
        etaText: formatEtaTime(0),
      };
      setTelemetry(arriveTelemetry);
      const arriveVelaFrame = buildVelaNavFrame({
        userLocation,
        prevLocation: prevLocationRef.current,
        polyline: route.polyline,
        pois,
        telemetry: arriveTelemetry,
        settings: watchSettings,
        forceVibrationPulses: 2,
      });
      pushFrameToVelaWatch(arriveVelaFrame, watchConnection, { force: true });
      if (watchConnection.miFitnessNotifFallback) {
        pushNavigationToWatch(arriveTelemetry, watchSettings, {
          force: true,
          customAlert: `🏁 Đã tới ${route.destinationName}`,
        });
      }
      stopNavigation();
      Alert.alert('Hoàn thành lộ trình', `Bạn đã đến ${route.destinationName}.`);
      return;
    }

    // Tự động chuyển sang chặng tiếp theo khi đi qua điểm rẽ
    if (distToManeuver < 28 && currentStepIdx < route.steps.length - 1) {
      setCurrentStepIdx((idx) => idx + 1);
      return;
    }

    // Tự động tìm lại đường nếu đi lệch lộ trình > 80m (chỉ khi chạy GPS thật)
    if (!isSimulating && !reroutingRef.current) {
      const offRouteMeters = minDistanceToPolylineMeters(userLocation, route.polyline);
      if (offRouteMeters > 80) {
        reroutingRef.current = true;
        if (preferences.voiceEnabled) {
          speakVietnamese('Đang tính toán lại lộ trình', { rate: preferences.voiceRate });
        }
        calculateRoute(
          userLocation,
          route.destinationLocation,
          route.destinationName,
          travelMode,
          preferences.mapProvider,
          preferences.googleMapsApiKey
        )
          .then((newRoute) => {
            setRoute(newRoute);
            setCurrentStepIdx(newRoute.steps.length > 1 ? 1 : 0);
          })
          .catch(() => {})
          .finally(() => {
            setTimeout(() => {
              reroutingRef.current = false;
            }, 6000);
          });
      }
    }

    const avgSpeedMs = Math.max(6, adjustedSpeed / 3.6);
    const estRemainingSec = Math.round(distToDest / avgSpeedMs);
    const activeLimit = detectedLimit ?? 50;

    const nextTelemetry = {
      isNavigating: true,
      direction: activeStep.direction,
      distanceToNextTurnMeters: distToManeuver,
      nextStreetName: activeStep.streetName,
      currentSpeedKmh: adjustedSpeed,
      speedLimitKmh: activeLimit,
      nearestCameraMeters: nearestCam,
      remainingDistanceMeters: distToDest,
      etaText: formatEtaTime(estRemainingSec),
    };

    setTelemetry(nextTelemetry);

    // Đọc giọng nói tiếng Việt tại mốc báo trước & mốc sắp rẽ
    if (preferences.voiceEnabled) {
      const warnThreshold = watchSettings.turnWarnDistanceMeters;
      if (
        distToManeuver <= warnThreshold &&
        distToManeuver > 45 &&
        announcedStepRef.current !== `warn-${currentStepIdx}`
      ) {
        announcedStepRef.current = `warn-${currentStepIdx}`;
        speakVietnamese(
          `Còn ${formatDistance(distToManeuver)}, ${directionLabelVi(
            activeStep.direction
          ).toLowerCase()} vào ${activeStep.streetName}`,
          { rate: preferences.voiceRate }
        );
      } else if (
        distToManeuver <= 40 &&
        announcedStepRef.current !== `now-${currentStepIdx}`
      ) {
        announcedStepRef.current = `now-${currentStepIdx}`;
        speakVietnamese(`${directionLabelVi(activeStep.direction)} ngay vào ${activeStep.streetName}`, {
          rate: preferences.voiceRate,
          force: true,
        });
      } else if (
        watchSettings.showSpeedAndLimit &&
        adjustedSpeed > activeLimit + watchSettings.overspeedThresholdKmh
      ) {
        speakVietnamese(`Chú ý vượt quá tốc độ giới hạn ${activeLimit} ki lô mét trên giờ`, {
          rate: preferences.voiceRate,
          dedupeKey: `overspeed-${activeLimit}`,
        });
      }
    }

    // 1. Đẩy khung hình Bản đồ Vector trực tiếp sang app Gnavi 222 (.rpk) trên Xiaomi Smart Band 9
    const velaFrame = buildVelaNavFrame({
      userLocation,
      prevLocation: prevLocationRef.current,
      polyline: route.polyline,
      pois,
      telemetry: nextTelemetry,
      settings: watchSettings,
    });
    prevLocationRef.current = userLocation;
    pushFrameToVelaWatch(velaFrame, watchConnection);

    // 2. Nếu người dùng vẫn bật Thông báo chữ dự phòng qua Mi Fitness thì gửi kèm
    if (watchConnection.miFitnessNotifFallback) {
      pushNavigationToWatch(nextTelemetry, watchSettings);
    }

    // Di chuyển camera bản đồ bám theo xe
    mapRef.current?.animateCamera(
      {
        center: userLocation,
        zoom: 17,
      },
      { duration: 450 }
    );
  }, [userLocation, rawGpsSpeedKmh, isNavigating, currentStepIdx]);

  const startRealNavigation = () => {
    if (!route) return;
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setIsSimulating(false);
    announcedStepRef.current = '';
    setCurrentStepIdx(route.steps.length > 1 ? 1 : 0);
    setIsNavigating(true);

    const firstStep = route.steps[route.steps.length > 1 ? 1 : 0];
    if (preferences.voiceEnabled) {
      speakVietnamese(
        `Bắt đầu dẫn đường tới ${route.destinationName}. ${firstStep.instruction}`,
        { rate: preferences.voiceRate, force: true }
      );
    }
  };

  const startSimulatedNavigation = () => {
    if (!route || route.polyline.length < 2) return;
    if (simTimerRef.current) clearInterval(simTimerRef.current);

    announcedStepRef.current = '';
    setCurrentStepIdx(route.steps.length > 1 ? 1 : 0);
    setIsSimulating(true);
    setIsNavigating(true);

    if (preferences.voiceEnabled) {
      speakVietnamese(
        `Bắt đầu chạy mô phỏng tới ${route.destinationName}. Kiểm tra chỉ dẫn trên đồng hồ của bạn.`,
        { rate: preferences.voiceRate, force: true }
      );
    }

    let polyIdx = 0;
    simTimerRef.current = setInterval(() => {
      polyIdx += 1;
      if (!route || polyIdx >= route.polyline.length) {
        if (simTimerRef.current) clearInterval(simTimerRef.current);
        setUserLocation(route.destinationLocation);
        setRawGpsSpeedKmh(0);
        return;
      }
      setUserLocation(route.polyline[polyIdx]);
      setRawGpsSpeedKmh(44);
    }, 1100);
  };

  const stopNavigation = () => {
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setIsSimulating(false);
    setIsNavigating(false);
    stopSpeaking();
  };

  const activeStep =
    route && route.steps.length > 0
      ? route.steps[Math.min(currentStepIdx, route.steps.length - 1)]
      : null;

  const adjustedSpeed = Math.max(0, Math.round(rawGpsSpeedKmh + watchSettings.gpsSpeedOffsetKmh));
  const activeLimit = telemetry.speedLimitKmh ?? 50;
  const isOverspeed = adjustedSpeed > activeLimit + watchSettings.overspeedThresholdKmh;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{
          ...userLocation,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
        mapType={preferences.mapProvider === 'google' ? 'standard' : 'none'}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        userInterfaceStyle="dark"
        onLongPress={(e) => {
          const coord = e.nativeEvent.coordinate;
          buildRouteToDestination(coord, 'Điểm ghim trên bản đồ');
        }}
      >
        {preferences.mapProvider !== 'google' && (
          <UrlTile
            urlTemplate="https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png"
            maximumZ={19}
            flipY={false}
          />
        )}
        {/* Vị trí xe (hữu ích khi chạy mô phỏng) */}
        <Marker coordinate={userLocation} anchor={{ x: 0.5, y: 0.5 }}>
          <View style={styles.vehicleDotOuter}>
            <View style={styles.vehicleDotInner} />
          </View>
        </Marker>

        {/* Đích đến */}
        {route && (
          <Marker
            coordinate={route.destinationLocation}
            title={route.destinationName}
            pinColor="#EF4444"
          />
        )}

        {/* Các điểm Camera trên đường */}
        {pois
          .filter((p) => p.type === 'camera')
          .map((cam) => (
            <Marker
              key={cam.id}
              coordinate={{ latitude: cam.lat, longitude: cam.lng }}
              title={cam.label || 'Camera giám sát'}
            >
              <View style={styles.camMarker}>
                <MaterialCommunityIcons name="camera" size={13} color="#FFFFFF" />
              </View>
            </Marker>
          ))}

        {/* Đường dẫn màu xanh dương */}
        {route && route.polyline.length > 1 && (
          <Polyline
            coordinates={route.polyline}
            strokeColor="#2563EB"
            strokeWidth={7}
          />
        )}
      </MapView>

      {/* PHẦN TRÊN: Banner chỉ đường Turn-by-Turn khi đang chạy, hoặc Thanh tìm kiếm khi chưa chạy */}
      {isNavigating && activeStep ? (
        <View style={styles.turnBanner}>
          <View style={styles.turnIconBox}>
            <ManeuverIcon direction={activeStep.direction} size={42} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.turnDistText}>
              {formatDistance(telemetry.distanceToNextTurnMeters)}
            </Text>
            <Text style={styles.turnStreetText} numberOfLines={2}>
              {activeStep.streetName}
            </Text>
            <Text style={styles.turnActionSub}>
              {directionLabelVi(activeStep.direction)}
              {isSimulating ? ' · ĐANG MÔ PHỎNG' : ''}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.voiceToggleCircle}
            onPress={() => updatePreferences({ voiceEnabled: !preferences.voiceEnabled })}
          >
            <Ionicons
              name={preferences.voiceEnabled ? 'volume-high' : 'volume-mute'}
              size={22}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.topSearchWrap}>
          <View style={styles.searchBarRow}>
            <TouchableOpacity style={styles.roundBackBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>

            <View style={styles.searchInputBox}>
              <Ionicons name="search" size={18} color="#A1A1AA" />
              <TextInput
                ref={searchInputRef}
                style={styles.searchInput}
                value={query}
                onChangeText={setQuery}
                placeholder="Nhập địa chỉ hoặc chạm giữ bản đồ..."
                placeholderTextColor="#A1A1AA"
                returnKeyType="search"
              />
              {query.length > 0 && (
                <TouchableOpacity onPress={() => setQuery('')}>
                  <Ionicons name="close-circle" size={18} color="#A1A1AA" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Chọn phương tiện: Xe máy / Ô tô / Đi bộ */}
          <View style={styles.modeChipsRow}>
            {(
              [
                { key: 'motorbike', label: 'Xe máy', icon: 'motorbike' },
                { key: 'car', label: 'Ô tô', icon: 'car' },
                { key: 'walk', label: 'Đi bộ', icon: 'walk' },
              ] as const
            ).map((m) => {
              const active = travelMode === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  style={[styles.modeChip, active && styles.modeChipActive]}
                  onPress={() => {
                    setTravelMode(m.key);
                    if (route) {
                      buildRouteToDestination(
                        route.destinationLocation,
                        route.destinationName,
                        m.key
                      );
                    }
                  }}
                >
                  <MaterialCommunityIcons
                    name={m.icon}
                    size={17}
                    color={active ? '#FFFFFF' : '#A1A1AA'}
                  />
                  <Text style={[styles.modeChipText, active && styles.modeChipTextActive]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={[styles.modeChip, showWatchOverlay && styles.modeChipActive]}
              onPress={() => setShowWatchOverlay((v) => !v)}
            >
              <Ionicons name="watch-outline" size={16} color="#FFFFFF" />
              <Text style={[styles.modeChipText, { color: '#FFFFFF' }]}>HUD</Text>
            </TouchableOpacity>
          </View>

          {/* Danh sách gợi ý tìm kiếm */}
          {(searching || results.length > 0) && (
            <View style={styles.dropdownBox}>
              {searching ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color="#3B82F6" />
                  <Text style={styles.loadingText}>Đang tìm địa điểm...</Text>
                </View>
              ) : (
                <FlatList
                  keyboardShouldPersistTaps="handled"
                  data={results}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.resultRow}
                      onPress={() => {
                        setQuery(item.title);
                        buildRouteToDestination(item.location, item.title);
                      }}
                    >
                      <Ionicons name="location-outline" size={20} color="#60A5FA" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.resultTitle}>{item.title}</Text>
                        <Text style={styles.resultSub} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  )}
                />
              )}
            </View>
          )}
        </View>
      )}

      {/* CỤM HUD ĐỒNG HỒ TRỰC QUAN NỔI TRÊN BẢN ĐỒ */}
      {showWatchOverlay && (
        <View style={styles.floatingWatchHud}>
          <BandPreview
            settings={watchSettings}
            telemetry={telemetry}
            forceVertical={watchSettings.wristMode === 'normal'}
            scale={watchSettings.wristMode === 'normal' ? 0.72 : 0.78}
          />
        </View>
      )}

      {/* CỤM BIỂN TỐC ĐỘ & TỐC ĐỘ HIỆN TẠI GÓC TRÁI DƯỚI */}
      {watchSettings.showSpeedAndLimit && (
        <View style={styles.speedFloatingCluster}>
          <View style={styles.bigLimitCircle}>
            <Text style={styles.bigLimitText}>{activeLimit}</Text>
          </View>
          <View
            style={[
              styles.bigCurrentSpeedBox,
              isOverspeed && { backgroundColor: '#DC2626' },
            ]}
          >
            <Text style={styles.bigSpeedVal}>{adjustedSpeed}</Text>
            <Text style={styles.bigSpeedUnit}>km/h</Text>
          </View>
          {watchSettings.showCameraAlert && telemetry.nearestCameraMeters !== null && (
            <View style={styles.camAlertPill}>
              <MaterialCommunityIcons name="camera" size={14} color="#FACC15" />
              <Text style={styles.camAlertText}>{telemetry.nearestCameraMeters} m</Text>
            </View>
          )}
        </View>
      )}

      {/* Nút định vị về vị trí của tôi */}
      <TouchableOpacity
        style={styles.recenterBtn}
        onPress={() =>
          mapRef.current?.animateToRegion(
            {
              ...userLocation,
              latitudeDelta: 0.012,
              longitudeDelta: 0.012,
            },
            450
          )
        }
      >
        <Ionicons name="locate" size={22} color="#FFFFFF" />
      </TouchableOpacity>

      {/* BOTTOM PANEL: Xem trước lộ trình / Điều khiển dẫn đường / Gợi ý điểm lưu sẵn */}
      <View style={styles.bottomSheet}>
        {loadingRoute ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color="#3B82F6" />
            <Text style={styles.loadingText}>Đang tính lộ trình tối ưu...</Text>
          </View>
        ) : isNavigating && route ? (
          <View style={styles.navBottomRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.etaMainText}>
                {telemetry.etaText} · {formatDistance(telemetry.remainingDistanceMeters)}
              </Text>
              <Text style={styles.destSubText} numberOfLines={1}>
                Đích: {route.destinationName}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.pushNowBtn}
              onPress={() => {
                const frame = buildVelaNavFrame({
                  userLocation,
                  prevLocation: prevLocationRef.current,
                  polyline: route.polyline,
                  pois,
                  telemetry,
                  settings: watchSettings,
                  forceVibrationPulses: 1,
                });
                pushFrameToVelaWatch(frame, watchConnection, { force: true });
                if (watchConnection.miFitnessNotifFallback) {
                  pushNavigationToWatch(telemetry, watchSettings, { force: true });
                }
              }}
            >
              <Ionicons name="watch-outline" size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.stopBtn} onPress={stopNavigation}>
              <Text style={styles.stopBtnText}>Kết thúc</Text>
            </TouchableOpacity>
          </View>
        ) : route ? (
          <View>
            <View style={styles.routeSummaryRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.routeDestTitle} numberOfLines={1}>
                  {route.destinationName}
                </Text>
                <Text style={styles.routeMetaText}>
                  {formatDistance(route.totalDistanceMeters)} · ~
                  {Math.max(1, Math.round(route.totalDurationSeconds / 60))} phút (Đến lúc{' '}
                  {formatEtaTime(route.totalDurationSeconds)})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setRoute(null);
                  setPois([]);
                }}
              >
                <Ionicons name="close-circle" size={26} color="#71717A" />
              </TouchableOpacity>
            </View>

            <View style={styles.startActionRow}>
              <TouchableOpacity style={styles.startGpsBtn} onPress={startRealNavigation}>
                <Ionicons name="navigate" size={18} color="#FFFFFF" />
                <Text style={styles.startGpsText}>Bắt đầu đi</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.simBtn} onPress={startSimulatedNavigation}>
                <Ionicons name="play-outline" size={18} color="#60A5FA" />
                <Text style={styles.simBtnText}>Chạy thử</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View>
            <Text style={styles.quickPickLabel}>
              Điểm đến nhanh (hoặc chạm giữ bất kỳ đâu trên bản đồ)
            </Text>
            <View style={styles.savedRow}>
              {preferences.savedPlaces.map((pl) => (
                <TouchableOpacity
                  key={pl.id}
                  style={styles.savedChip}
                  onPress={() =>
                    buildRouteToDestination(
                      { latitude: pl.lat, longitude: pl.lng },
                      pl.name
                    )
                  }
                >
                  <Ionicons name="bookmark" size={14} color="#60A5FA" />
                  <Text style={styles.savedChipText}>{pl.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topSearchWrap: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 10 : 14,
    left: 14,
    right: 14,
    zIndex: 20,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roundBackBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(22,22,26,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2E2E36',
  },
  searchInputBox: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(22,22,26,0.95)',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#2E2E36',
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
  },
  modeChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(22,22,26,0.92)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2E2E36',
  },
  modeChipActive: {
    backgroundColor: '#2563EB',
    borderColor: '#3B82F6',
  },
  modeChipText: {
    color: '#A1A1AA',
    fontSize: 13,
    fontWeight: '700',
  },
  modeChipTextActive: {
    color: '#FFFFFF',
  },
  dropdownBox: {
    marginTop: 8,
    backgroundColor: 'rgba(22,22,26,0.97)',
    borderRadius: 18,
    maxHeight: 240,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#2E2E36',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#27272A',
  },
  resultTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  resultSub: {
    color: '#A1A1AA',
    fontSize: 12.5,
    marginTop: 2,
  },
  turnBanner: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    backgroundColor: 'rgba(18,24,38,0.96)',
    borderRadius: 24,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1.5,
    borderColor: '#2563EB',
    zIndex: 25,
  },
  turnIconBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  turnDistText: {
    color: '#FDE047',
    fontSize: 27,
    fontWeight: '900',
  },
  turnStreetText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 1,
  },
  turnActionSub: {
    color: '#93C5FD',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  voiceToggleCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingWatchHud: {
    position: 'absolute',
    right: 6,
    top: 128,
    zIndex: 15,
  },
  speedFloatingCluster: {
    position: 'absolute',
    left: 16,
    bottom: 152,
    alignItems: 'center',
    gap: 6,
    zIndex: 15,
  },
  bigLimitCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 5,
    borderColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigLimitText: {
    color: '#111827',
    fontSize: 18,
    fontWeight: '900',
  },
  bigCurrentSpeedBox: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigSpeedVal: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    lineHeight: 20,
  },
  bigSpeedUnit: {
    color: '#DBEAFE',
    fontSize: 10,
    fontWeight: '700',
  },
  camAlertPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15,15,18,0.92)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FACC15',
  },
  camAlertText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  recenterBtn: {
    position: 'absolute',
    right: 16,
    bottom: 152,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(22,22,26,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2E2E36',
    zIndex: 15,
  },
  bottomSheet: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 14,
    backgroundColor: 'rgba(20,20,24,0.97)',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2E2E36',
    zIndex: 20,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  loadingText: {
    color: '#E4E4E7',
    fontSize: 14.5,
  },
  routeSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  routeDestTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  routeMetaText: {
    color: '#93C5FD',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },
  startActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  startGpsBtn: {
    flex: 1.35,
    backgroundColor: '#2563EB',
    borderRadius: 18,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  startGpsText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  simBtn: {
    flex: 1,
    backgroundColor: '#27272A',
    borderRadius: 18,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  simBtnText: {
    color: '#60A5FA',
    fontSize: 15,
    fontWeight: '700',
  },
  navBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  etaMainText: {
    color: '#22C55E',
    fontSize: 20,
    fontWeight: '800',
  },
  destSubText: {
    color: '#A1A1AA',
    fontSize: 13,
    marginTop: 2,
  },
  pushNowBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 18,
  },
  stopBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  quickPickLabel: {
    color: '#A1A1AA',
    fontSize: 13,
    marginBottom: 10,
  },
  savedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  savedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#27272A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  savedChipText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  vehicleDotOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(37,99,235,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleDotInner: {
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#2563EB',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  camMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#EA580C',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
