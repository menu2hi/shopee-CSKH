import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LiveNavTelemetry, WatchDisplaySettings } from '../types/navigation';
import { formatDistance } from '../services/routingService';
import { ManeuverIcon } from './ManeuverIcon';

interface BandPreviewProps {
  settings: WatchDisplaySettings;
  telemetry: LiveNavTelemetry;
  forceVertical?: boolean;
  scale?: number;
}

export const BandPreview: React.FC<BandPreviewProps> = ({
  settings,
  telemetry,
  forceVertical = false,
  scale = 1,
}) => {
  const isHorizontal = !forceVertical && settings.wristMode !== 'normal';

  const nowTimeText = useMemo(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }, []);

  const adjustedSpeed = Math.max(
    0,
    Math.round(telemetry.currentSpeedKmh + settings.gpsSpeedOffsetKmh)
  );
  const speedLimit = telemetry.speedLimitKmh ?? 50;
  const distText = formatDistance(telemetry.distanceToNextTurnMeters);
  const streetText = telemetry.nextStreetName || 'Lê Thánh Tôn';
  const cameraDist = telemetry.nearestCameraMeters ?? 350;
  const fontMult = settings.fontSize === 'large' ? 1.12 : 1;

  const dimOpacity =
    settings.brightnessMode === 'manual'
      ? Math.max(0, Math.min(0.65, (100 - settings.manualBrightnessPercent) / 130))
      : 0;

  if (isHorizontal) {
    return (
      <View style={[styles.hWrapper, { transform: [{ scale }] }]}>
        {/* Dây đeo trái */}
        <View style={styles.hStrapLeft}>
          <View style={styles.hStrapGroove} />
          <View style={styles.hStrapGroove} />
        </View>

        {/* Mặt đồng hồ nằm ngang */}
        <View style={styles.hBezel}>
          <View style={styles.hScreen}>
            {/* Bản đồ vector nền */}
            <Svg width="100%" height="100%" viewBox="0 0 320 140" style={StyleSheet.absoluteFill}>
              <Rect x="0" y="0" width="320" height="140" fill="#5A5D64" />
              {/* Khối tòa nhà */}
              <Rect x="10" y="8" width="95" height="45" fill="#2A2C30" rx="3" />
              <Rect x="125" y="15" width="58" height="65" fill="#32353A" rx="3" />
              <Rect x="115" y="92" width="55" height="36" fill="#26282C" rx="3" />
              <Rect x="225" y="14" width="75" height="50" fill="#32353A" rx="3" />
              <Rect x="230" y="80" width="70" height="52" fill="#2A2C30" rx="3" />
              {/* Đường phụ */}
              <Line x1="0" y1="68" x2="320" y2="68" stroke="#787C85" strokeWidth="8" />
              <Line
                x1="120"
                y1="0"
                x2="120"
                y2="140"
                stroke="#43464C"
                strokeWidth="5"
                strokeDasharray="4,4"
              />
              {/* Lộ trình chính màu xanh dương */}
              <Path d="M 200 140 L 200 0" stroke="#FFFFFF" strokeWidth="13" />
              <Path d="M 200 140 L 200 0" stroke="#2563EB" strokeWidth="9" />
              {/* Chấm vị trí GPS */}
              <Circle cx="200" cy="96" r="11" fill="#FFFFFF" />
              <Polygon points="200,88 195,101 200,98 205,101" fill="#2563EB" />
            </Svg>

            {/* Nửa trái phủ mờ hiển thị mũi tên + mét + tên đường */}
            <View style={styles.hLeftPanel}>
              <ManeuverIcon direction={telemetry.direction} size={34} color="#FFFFFF" />
              <Text style={[styles.hDistText, { fontSize: 23 * fontMult }]} numberOfLines={1}>
                {distText}
              </Text>
              <Text style={[styles.hStreetText, { fontSize: 13 * fontMult }]} numberOfLines={1}>
                {streetText}
              </Text>
              {settings.showEtaAndDistance && (
                <Text style={styles.hEtaText} numberOfLines={1}>
                  {telemetry.etaText} · {formatDistance(telemetry.remainingDistanceMeters)}
                </Text>
              )}
            </View>

            {/* Icon Camera cảnh báo giữa màn hình */}
            {settings.showCameraAlert && (
              <View style={styles.hCameraWrap}>
                <View style={styles.hCameraCircle}>
                  <MaterialCommunityIcons name="camera" size={12} color="#FFFFFF" />
                </View>
                <View style={styles.hCameraLabelPill}>
                  <Text style={styles.hCameraLabelText}>{cameraDist} m</Text>
                </View>
              </View>
            )}

            {/* Giờ hiện tại ở trên cùng */}
            {settings.showCurrentTime && (
              <View style={styles.hClockPill}>
                <Text style={styles.clockText}>{nowTimeText}</Text>
              </View>
            )}

            {/* Cột phải: Biển giới hạn tốc độ & Tốc độ hiện tại */}
            {settings.showSpeedAndLimit && (
              <View style={styles.hRightSpeedCol}>
                <View style={styles.speedLimitSign}>
                  <Text style={styles.speedLimitText}>{speedLimit}</Text>
                </View>
                <View style={styles.currentSpeedCircle}>
                  <Text style={styles.currentSpeedVal}>{adjustedSpeed}</Text>
                  <Text style={styles.currentSpeedUnit}>km/h</Text>
                </View>
              </View>
            )}

            {dimOpacity > 0 && (
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dimOpacity})` }]}
              />
            )}
          </View>
        </View>

        {/* Dây đeo phải */}
        <View style={styles.hStrapRight}>
          <View style={styles.hStrapGroove} />
          <View style={styles.hStrapGroove} />
        </View>
      </View>
    );
  }

  // Chế độ dọc (Portrait Pill - Xiaomi Smart Band 9)
  return (
    <View style={[styles.vWrapper, { transform: [{ scale }] }]}>
      {/* Dây đeo trên */}
      <View style={styles.vStrapTop}>
        <View style={styles.vStrapGroove} />
        <View style={styles.vStrapGroove} />
      </View>

      {/* Khung viền viên thuốc */}
      <View style={styles.vBezel}>
        <View style={styles.vScreen}>
          <Svg width="100%" height="100%" viewBox="0 0 144 330" style={StyleSheet.absoluteFill}>
            <Rect x="0" y="0" width="144" height="330" fill="#5A5D64" />
            {/* Các khối nhà bản đồ */}
            <Rect x="8" y="25" width="48" height="75" fill="#2D3035" rx="3" />
            <Rect x="95" y="20" width="42" height="90" fill="#32353B" rx="3" />
            <Rect x="8" y="135" width="52" height="80" fill="#26292E" rx="3" />
            <Rect x="95" y="140" width="42" height="95" fill="#2D3035" rx="3" />
            {/* Đường cắt ngang */}
            <Line x1="0" y1="108" x2="144" y2="108" stroke="#7A7E87" strokeWidth="10" />
            <Line x1="0" y1="235" x2="144" y2="235" stroke="#7A7E87" strokeWidth="8" />
            {/* Lộ trình xanh dương có khúc rẽ */}
            <Path
              d="M 76 260 L 76 108 L 35 108"
              stroke="#FFFFFF"
              strokeWidth="12"
              fill="none"
              strokeLinejoin="round"
            />
            <Path
              d="M 76 260 L 76 108 L 35 108"
              stroke="#2563EB"
              strokeWidth="8"
              fill="none"
              strokeLinejoin="round"
            />
            {/* Chấm vị trí hiện tại */}
            <Circle cx="76" cy="212" r="13" fill="#FFFFFF" />
            <Polygon points="76,202 70,217 76,214 82,217" fill="#2563EB" />
          </Svg>

          {/* Giờ trên đỉnh */}
          {settings.showCurrentTime && (
            <View style={styles.vClockPill}>
              <Text style={styles.clockText}>{nowTimeText}</Text>
            </View>
          )}

          {/* Biển giới hạn tốc độ & tốc độ hiện tại bên trái */}
          {settings.showSpeedAndLimit && (
            <View style={styles.vSpeedStack}>
              <View style={styles.speedLimitSign}>
                <Text style={styles.speedLimitText}>{speedLimit}</Text>
              </View>
              <View style={styles.currentSpeedCircle}>
                <Text style={styles.currentSpeedVal}>{adjustedSpeed}</Text>
                <Text style={styles.currentSpeedUnit}>km/h</Text>
              </View>
            </View>
          )}

          {/* Nhãn Camera 350 m */}
          {settings.showCameraAlert && (
            <View style={styles.vCameraBadge}>
              <Text style={styles.vCameraBadgeText}>Camera {cameraDist} m</Text>
            </View>
          )}

          {/* Phần chỉ dẫn rẽ dưới đáy mặt đồng hồ */}
          <View style={styles.vBottomOverlay}>
            <View style={styles.vTurnRow}>
              <ManeuverIcon direction={telemetry.direction} size={24} color="#FFFFFF" />
              <Text style={[styles.vDistText, { fontSize: 19 * fontMult }]} numberOfLines={1}>
                {distText}
              </Text>
            </View>
            <Text style={[styles.vStreetText, { fontSize: 12.5 * fontMult }]} numberOfLines={1}>
              {streetText}
            </Text>
            {settings.showEtaAndDistance && (
              <Text style={styles.vEtaText} numberOfLines={1}>
                {telemetry.etaText} · {formatDistance(telemetry.remainingDistanceMeters)}
              </Text>
            )}
          </View>

          {dimOpacity > 0 && (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dimOpacity})` }]}
            />
          )}
        </View>
      </View>

      {/* Dây đeo dưới */}
      <View style={styles.vStrapBottom}>
        <View style={styles.vStrapGroove} />
        <View style={styles.vStrapGroove} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // Vertical Band 9
  vWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  vStrapTop: {
    width: 92,
    height: 22,
    backgroundColor: '#18181B',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    justifyContent: 'space-evenly',
    paddingHorizontal: 8,
    marginBottom: -4,
  },
  vStrapBottom: {
    width: 92,
    height: 22,
    backgroundColor: '#18181B',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    justifyContent: 'space-evenly',
    paddingHorizontal: 8,
    marginTop: -4,
  },
  vStrapGroove: {
    height: 2,
    backgroundColor: '#27272A',
    borderRadius: 1,
  },
  vBezel: {
    width: 150,
    height: 332,
    borderRadius: 75,
    backgroundColor: '#52525B',
    padding: 5,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 8,
  },
  vScreen: {
    flex: 1,
    borderRadius: 70,
    overflow: 'hidden',
    backgroundColor: '#27272A',
    position: 'relative',
  },
  vClockPill: {
    alignSelf: 'center',
    marginTop: 10,
    backgroundColor: 'rgba(20,20,23,0.82)',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 10,
  },
  clockText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  vSpeedStack: {
    position: 'absolute',
    top: 46,
    left: 10,
    alignItems: 'center',
    gap: 5,
  },
  speedLimitSign: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 3.5,
    borderColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedLimitText: {
    color: '#111827',
    fontSize: 12,
    fontWeight: '800',
  },
  currentSpeedCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentSpeedVal: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 13,
  },
  currentSpeedUnit: {
    color: '#DBEAFE',
    fontSize: 7,
    fontWeight: '600',
    lineHeight: 8,
  },
  vCameraBadge: {
    position: 'absolute',
    bottom: 84,
    alignSelf: 'center',
    backgroundColor: 'rgba(15,15,18,0.9)',
    borderWidth: 1,
    borderColor: '#FACC15',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  vCameraBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  vBottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 8,
    paddingBottom: 16,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(18,18,22,0.88)',
    alignItems: 'center',
  },
  vTurnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  vDistText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  vStreetText: {
    color: '#F4F4F5',
    fontWeight: '700',
    marginTop: 2,
  },
  vEtaText: {
    color: '#93C5FD',
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 1,
  },

  // Horizontal Band 9
  hWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  hStrapLeft: {
    width: 22,
    height: 88,
    backgroundColor: '#18181B',
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingVertical: 8,
    marginRight: -4,
  },
  hStrapRight: {
    width: 22,
    height: 88,
    backgroundColor: '#18181B',
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingVertical: 8,
    marginLeft: -4,
  },
  hStrapGroove: {
    width: 2,
    backgroundColor: '#27272A',
    borderRadius: 1,
  },
  hBezel: {
    width: 308,
    height: 144,
    borderRadius: 72,
    backgroundColor: '#52525B',
    padding: 5,
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 10,
    elevation: 8,
  },
  hScreen: {
    flex: 1,
    borderRadius: 67,
    overflow: 'hidden',
    backgroundColor: '#27272A',
    position: 'relative',
  },
  hLeftPanel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 124,
    backgroundColor: 'rgba(24,24,28,0.78)',
    paddingLeft: 22,
    paddingRight: 8,
    justifyContent: 'center',
  },
  hDistText: {
    color: '#FDE047',
    fontWeight: '800',
    marginTop: 2,
  },
  hStreetText: {
    color: '#FFFFFF',
    fontWeight: '700',
    marginTop: 2,
  },
  hEtaText: {
    color: '#93C5FD',
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 2,
  },
  hCameraWrap: {
    position: 'absolute',
    top: 20,
    left: 130,
    alignItems: 'center',
  },
  hCameraCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#EA580C',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hCameraLabelPill: {
    marginTop: 2,
    backgroundColor: 'rgba(17,17,20,0.86)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  hCameraLabelText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  hClockPill: {
    position: 'absolute',
    top: 10,
    left: 175,
    backgroundColor: 'rgba(20,20,23,0.85)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9,
  },
  hRightSpeedCol: {
    position: 'absolute',
    right: 16,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
});
