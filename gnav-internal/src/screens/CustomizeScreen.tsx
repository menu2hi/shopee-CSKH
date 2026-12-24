import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppContext } from '../context/AppContext';
import { BandPreview } from '../components/BandPreview';
import { runWatchVibrationDemo } from '../services/watchBridgeService';
import { buildVelaNavFrame, pushFrameToVelaWatch } from '../services/velaMapPayloadService';
import { BrightnessMode, WristMode } from '../types/navigation';

type SubPage =
  | 'root'
  | 'map'
  | 'fontsize'
  | 'info'
  | 'speed'
  | 'brightness'
  | 'vibration'
  | 'wrist';

interface CustomizeScreenProps {
  onBackToHome: () => void;
}

export const CustomizeScreen: React.FC<CustomizeScreenProps> = ({ onBackToHome }) => {
  const { watchSettings, watchConnection, updateWatchSettings, resetWatchSettings, telemetry } =
    useAppContext();
  const [subPage, setSubPage] = useState<SubPage>('root');
  const [infoModal, setInfoModal] = useState<'battery' | 'raise' | null>(null);
  const [testingVib, setTestingVib] = useState(false);

  const handleBack = () => {
    if (subPage === 'root') {
      onBackToHome();
    } else {
      setSubPage('root');
    }
  };

  const pageTitles: Record<SubPage, string> = {
    root: 'Tùy chỉnh giao diện',
    map: 'Bản đồ',
    fontsize: 'Cỡ & vị trí',
    info: 'Thông tin',
    speed: 'Tốc độ',
    brightness: 'Độ sáng',
    vibration: 'Rung',
    wrist: 'Tay đeo',
  };

  const wristSummary =
    watchSettings.wristMode === 'normal'
      ? 'Thường'
      : watchSettings.wristMode === 'left'
      ? 'Tay trái'
      : 'Tay phải';

  const brightnessSummary =
    watchSettings.brightnessMode === 'watch'
      ? 'Theo đồng hồ'
      : watchSettings.brightnessMode === 'auto'
      ? 'Tự động'
      : `${watchSettings.manualBrightnessPercent}%`;

  const infoSummary = [
    watchSettings.showCurrentTime ? 'Giờ' : null,
    watchSettings.showEtaAndDistance ? 'ETA' : null,
  ]
    .filter(Boolean)
    .join(' · ') || 'Đang tắt';

  const speedSummary = [
    watchSettings.showSpeedAndLimit ? 'Tốc độ' : null,
    watchSettings.showCameraAlert ? 'Camera' : null,
  ]
    .filter(Boolean)
    .join(' · ') || 'Đang tắt';

  const renderMenuCard = (
    key: SubPage,
    title: string,
    subtitle: string,
    iconBg: string,
    iconNode: React.ReactNode,
    halfWidth?: boolean
  ) => (
    <TouchableOpacity
      key={key}
      style={[styles.menuCard, halfWidth && styles.menuCardHalf]}
      activeOpacity={0.8}
      onPress={() => setSubPage(key)}
    >
      <View style={[styles.menuIconCircle, { backgroundColor: iconBg }]}>{iconNode}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuCardTitle}>{title}</Text>
        <Text style={styles.menuCardSub} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#71717A" />
    </TouchableOpacity>
  );

  const renderRoot = () => {
    const isHorizontal = watchSettings.wristMode !== 'normal';
    const cards = [
      renderMenuCard(
        'map',
        'Bản đồ',
        `${watchSettings.mapDetail === 'sharp' ? 'Sắc nét' : 'Tiêu chuẩn'} · ${
          watchSettings.mapZoom === 'near'
            ? 'Gần'
            : watchSettings.mapZoom === 'medium'
            ? 'Vừa'
            : 'Xa'
        }`,
        '#2563EB',
        <Ionicons name="map-outline" size={20} color="#FFFFFF" />,
        isHorizontal
      ),
      ...(!isHorizontal
        ? [
            renderMenuCard(
              'fontsize',
              'Cỡ & vị trí',
              watchSettings.fontSize === 'default' ? 'Mặc định' : 'Chữ lớn',
              '#D97706',
              <MaterialCommunityIcons name="format-size" size={20} color="#FFFFFF" />,
              false
            ),
          ]
        : []),
      renderMenuCard(
        'info',
        'Thông tin',
        infoSummary,
        '#0891B2',
        <Ionicons name="time-outline" size={20} color="#FFFFFF" />,
        isHorizontal
      ),
      renderMenuCard(
        'speed',
        'Tốc độ',
        speedSummary,
        '#DC2626',
        <Ionicons name="speedometer-outline" size={20} color="#FFFFFF" />,
        isHorizontal
      ),
      renderMenuCard(
        'brightness',
        'Độ sáng',
        brightnessSummary,
        '#EA580C',
        <Ionicons name="sunny-outline" size={20} color="#FFFFFF" />,
        isHorizontal
      ),
      renderMenuCard(
        'vibration',
        'Rung',
        watchSettings.vibrateOnTurn ? `Rẽ ${watchSettings.turnWarnDistanceMeters} m` : 'Đang tắt',
        '#E11D48',
        <MaterialCommunityIcons name="vibrate" size={20} color="#FFFFFF" />,
        isHorizontal
      ),
      renderMenuCard(
        'wrist',
        'Tay đeo',
        wristSummary,
        '#4F46E5',
        <Ionicons name="watch-outline" size={20} color="#FFFFFF" />,
        isHorizontal
      ),
    ];

    return (
      <>
        {isHorizontal ? (
          <View>
            <View style={styles.previewCenterBox}>
              <BandPreview settings={watchSettings} telemetry={telemetry} />
            </View>
            <View style={styles.gridWrap}>{cards}</View>
          </View>
        ) : (
          <View style={styles.verticalSplitRow}>
            <View style={styles.leftWatchPane}>
              <BandPreview settings={watchSettings} telemetry={telemetry} scale={0.94} />
            </View>
            <View style={styles.rightMenuStack}>{cards}</View>
          </View>
        )}

        {/* Tiết kiệm pin */}
        <View style={styles.switchCard}>
          <View style={styles.switchLabelWrap}>
            <Text style={styles.switchTitle}>Tiết kiệm pin</Text>
            <TouchableOpacity onPress={() => setInfoModal('battery')}>
              <Ionicons name="alert-circle-outline" size={21} color="#3B82F6" />
            </TouchableOpacity>
          </View>
          <Switch
            value={watchSettings.batterySaver}
            onValueChange={(v) => updateWatchSettings({ batterySaver: v })}
            trackColor={{ false: '#3F3F46', true: '#3B82F6' }}
            thumbColor="#FFFFFF"
          />
        </View>

        {/* Giơ tay xem đường Beta */}
        <View style={styles.switchCard}>
          <View style={styles.switchLabelWrap}>
            <Text style={styles.switchTitle}>Giơ tay xem đường</Text>
            <View style={styles.betaBadge}>
              <Text style={styles.betaText}>Beta</Text>
            </View>
            <TouchableOpacity onPress={() => setInfoModal('raise')}>
              <Ionicons name="alert-circle-outline" size={21} color="#3B82F6" />
            </TouchableOpacity>
          </View>
          <Switch
            value={watchSettings.raiseToWakeNav}
            onValueChange={(v) => updateWatchSettings({ raiseToWakeNav: v })}
            trackColor={{ false: '#3F3F46', true: '#3B82F6' }}
            thumbColor="#FFFFFF"
          />
        </View>

        {/* Khôi phục mặc định */}
        <TouchableOpacity
          style={styles.resetCard}
          onPress={() =>
            Alert.alert('Khôi phục mặc định', 'Đặt lại toàn bộ tùy chỉnh giao diện về mặc định?', [
              { text: 'Hủy', style: 'cancel' },
              { text: 'Khôi phục', style: 'destructive', onPress: resetWatchSettings },
            ])
          }
        >
          <Text style={styles.resetText}>Khôi phục mặc định</Text>
        </TouchableOpacity>
      </>
    );
  };

  const renderInfoSubPage = () => (
    <>
      <View style={styles.previewCenterBox}>
        <BandPreview settings={watchSettings} telemetry={telemetry} />
      </View>
      <View style={styles.groupCard}>
        <View style={styles.groupRow}>
          <Text style={styles.switchTitle}>Giờ hiện tại</Text>
          <Switch
            value={watchSettings.showCurrentTime}
            onValueChange={(v) => updateWatchSettings({ showCurrentTime: v })}
            trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
            thumbColor="#FFFFFF"
          />
        </View>
        <View style={styles.divider} />
        <View style={styles.groupRow}>
          <Text style={styles.switchTitle}>Giờ đến và quãng đường</Text>
          <Switch
            value={watchSettings.showEtaAndDistance}
            onValueChange={(v) => updateWatchSettings({ showEtaAndDistance: v })}
            trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>
    </>
  );

  const renderSpeedSubPage = () => {
    const sampleGps = 50;
    const watchShown = sampleGps + watchSettings.gpsSpeedOffsetKmh;
    const offsetSign =
      watchSettings.gpsSpeedOffsetKmh > 0
        ? `+${watchSettings.gpsSpeedOffsetKmh}`
        : `${watchSettings.gpsSpeedOffsetKmh}`;

    return (
      <>
        <View style={styles.previewCenterBox}>
          <BandPreview settings={watchSettings} telemetry={telemetry} />
        </View>

        <View style={styles.groupCard}>
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Tốc độ và biển giới hạn</Text>
            <Switch
              value={watchSettings.showSpeedAndLimit}
              onValueChange={(v) => updateWatchSettings({ showSpeedAndLimit: v })}
              trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Camera</Text>
            <Switch
              value={watchSettings.showCameraAlert}
              onValueChange={(v) => updateWatchSettings({ showCameraAlert: v })}
              trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.groupCard}>
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Rung khi vượt tốc độ</Text>
            <Switch
              value={watchSettings.vibrateOnOverspeed}
              onValueChange={(v) => updateWatchSettings({ vibrateOnOverspeed: v })}
              trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Khi vượt quá</Text>
            <View style={styles.stepperRow}>
              <TouchableOpacity
                style={styles.roundStepBtn}
                onPress={() =>
                  updateWatchSettings({
                    overspeedThresholdKmh: Math.max(0, watchSettings.overspeedThresholdKmh - 1),
                  })
                }
              >
                <Text style={styles.roundStepText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.stepValueText}>{watchSettings.overspeedThresholdKmh} km/h</Text>
              <TouchableOpacity
                style={styles.roundStepBtn}
                onPress={() =>
                  updateWatchSettings({
                    overspeedThresholdKmh: Math.min(20, watchSettings.overspeedThresholdKmh + 1),
                  })
                }
              >
                <Text style={styles.roundStepText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <Text style={styles.sectionHeader}>Biển báo khác</Text>
        <View style={styles.groupCard}>
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Khu đông dân cư</Text>
            <Switch
              value={watchSettings.warnResidentialArea}
              onValueChange={(v) => updateWatchSettings({ warnResidentialArea: v })}
              trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Cấm rẽ, cấm quay đầu</Text>
            <Switch
              value={watchSettings.warnNoTurnUturn}
              onValueChange={(v) => updateWatchSettings({ warnNoTurnUturn: v })}
              trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Cấm đi thẳng, cấm vào</Text>
            <Switch
              value={watchSettings.warnNoStraightEntry}
              onValueChange={(v) => updateWatchSettings({ warnNoStraightEntry: v })}
              trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>
        <Text style={styles.helperCaption}>Biển nào bật thì đồng hồ báo thêm khi sắp tới.</Text>

        <View style={styles.groupCard}>
          <View style={styles.calibTopRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.switchTitle}>Hiệu chỉnh tốc độ GPS</Text>
              <Text style={styles.calibSubText}>
                {offsetSign} km/h · GPS {sampleGps} km/h{'\n'}→ đồng hồ hiện {watchShown} km/h
              </Text>
            </View>
            <View style={styles.joinedStepper}>
              <TouchableOpacity
                style={styles.joinedBtn}
                onPress={() =>
                  updateWatchSettings({
                    gpsSpeedOffsetKmh: Math.max(-15, watchSettings.gpsSpeedOffsetKmh - 1),
                  })
                }
              >
                <Text style={styles.roundStepText}>−</Text>
              </TouchableOpacity>
              <View style={styles.joinedSep} />
              <TouchableOpacity
                style={styles.joinedBtn}
                onPress={() =>
                  updateWatchSettings({
                    gpsSpeedOffsetKmh: Math.min(15, watchSettings.gpsSpeedOffsetKmh + 1),
                  })
                }
              >
                <Text style={styles.roundStepText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.calibDesc}>
            So tốc độ trên đồng hồ với đồng hồ xe khi chạy đều. Đồng hồ hiện cao hơn xe (ví dụ 52 khi
            xe chỉ 50): bấm − cho đến khi khớp. Đồng hồ hiện thấp hơn xe: bấm +. Cảnh báo quá tốc độ
            dùng tốc độ đã hiệu chỉnh.
          </Text>
        </View>
      </>
    );
  };

  const renderBrightnessSubPage = () => {
    const modes: { key: BrightnessMode; label: string }[] = [
      { key: 'watch', label: 'Theo đồng hồ' },
      { key: 'auto', label: 'Tự động' },
      { key: 'manual', label: 'Thủ công' },
    ];
    const presets = [20, 40, 60, 70, 85, 100];

    return (
      <>
        <View style={styles.groupCard}>
          <View style={styles.segmentContainer}>
            {modes.map((m) => {
              const active = watchSettings.brightnessMode === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => updateWatchSettings({ brightnessMode: m.key })}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {watchSettings.brightnessMode === 'manual' && (
            <View style={{ marginTop: 18 }}>
              <View style={styles.brightRow}>
                <Ionicons name="sunny-outline" size={18} color="#A1A1AA" />
                <View style={styles.brightBarBg}>
                  <View
                    style={[
                      styles.brightBarFill,
                      { width: `${watchSettings.manualBrightnessPercent}%` },
                    ]}
                  />
                </View>
                <Ionicons name="sunny" size={22} color="#E4E4E7" />
                <Text style={styles.brightPercentText}>
                  {watchSettings.manualBrightnessPercent}%
                </Text>
              </View>
              <View style={styles.presetRow}>
                {presets.map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.presetChip,
                      watchSettings.manualBrightnessPercent === p && styles.presetChipActive,
                    ]}
                    onPress={() => updateWatchSettings({ manualBrightnessPercent: p })}
                  >
                    <Text style={styles.presetChipText}>{p}%</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </View>

        <Text style={styles.helperCaption}>
          {watchSettings.brightnessMode === 'watch'
            ? 'Màn hình theo cài đặt của đồng hồ.'
            : watchSettings.brightnessMode === 'auto'
            ? 'Khi dẫn đường, đồng hồ tự chỉnh theo ánh sáng xung quanh.'
            : 'Chỉ dùng khi dẫn đường. Càng sáng càng hao pin.'}
        </Text>
      </>
    );
  };

  const renderVibrationSubPage = () => {
    const turnDistances: (50 | 100 | 200 | 300 | 500)[] = [50, 100, 200, 300, 500];
    const camDistances: (100 | 200 | 300 | 500)[] = [100, 200, 300, 500];
    const pulses: (1 | 2 | 3)[] = [1, 2, 3];

    return (
      <>
        <View style={styles.groupCard}>
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Rung báo rẽ</Text>
            <Switch
              value={watchSettings.vibrateOnTurn}
              onValueChange={(v) => updateWatchSettings({ vibrateOnTurn: v })}
              trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.divider} />

          <Text style={[styles.switchTitle, { marginTop: 12, marginBottom: 10 }]}>
            Báo trước (mét)
          </Text>
          <View style={styles.segmentContainer}>
            {turnDistances.map((d) => {
              const active = watchSettings.turnWarnDistanceMeters === d;
              return (
                <TouchableOpacity
                  key={d}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => updateWatchSettings({ turnWarnDistanceMeters: d })}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{d}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.divider, { marginTop: 14 }]} />
          <View style={styles.pulseRow}>
            <Text style={styles.pulseLabel}>Số nhịp khi rẽ{'\n'}trái</Text>
            <View style={[styles.segmentContainer, { width: 175 }]}>
              {pulses.map((p) => {
                const active = watchSettings.leftTurnPulses === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => updateWatchSettings({ leftTurnPulses: p })}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.divider} />
          <View style={styles.pulseRow}>
            <Text style={styles.pulseLabel}>Số nhịp khi rẽ{'\n'}phải</Text>
            <View style={[styles.segmentContainer, { width: 175 }]}>
              {pulses.map((p) => {
                const active = watchSettings.rightTurnPulses === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => updateWatchSettings({ rightTurnPulses: p })}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.divider} />
          <View style={styles.pulseRow}>
            <Text style={styles.pulseLabel}>Số nhịp tại điểm{'\n'}rẽ</Text>
            <View style={[styles.segmentContainer, { width: 175 }]}>
              {pulses.map((p) => {
                const active = watchSettings.atTurnPulses === p;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => updateWatchSettings({ atTurnPulses: p })}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.groupCard}>
          <View style={styles.groupRow}>
            <Text style={styles.switchTitle}>Rung khi sắp tới camera</Text>
            <Switch
              value={watchSettings.vibrateOnCamera}
              onValueChange={(v) => updateWatchSettings({ vibrateOnCamera: v })}
              trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={styles.divider} />
          <Text style={[styles.switchTitle, { marginTop: 12, marginBottom: 10 }]}>
            Báo trước (mét)
          </Text>
          <View style={styles.segmentContainer}>
            {camDistances.map((d) => {
              const active = watchSettings.cameraWarnDistanceMeters === d;
              return (
                <TouchableOpacity
                  key={d}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => updateWatchSettings({ cameraWarnDistanceMeters: d })}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{d}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <TouchableOpacity
          style={[styles.primaryBlueBtn, testingVib && { opacity: 0.6 }]}
          disabled={testingVib}
          onPress={async () => {
            setTestingVib(true);
            try {
              // Gửi chuỗi rung & đổi mũi tên bản đồ trực tiếp sang app Gnavi 222 (.rpk)
              const steps: { dir: 'left' | 'right' | 'straight'; dist: number; pulses: number; st: string }[] = [
                { dir: 'left', dist: 120, pulses: watchSettings.leftTurnPulses, st: 'Rẽ trái (Thử)' },
                { dir: 'right', dist: 80, pulses: watchSettings.rightTurnPulses, st: 'Rẽ phải (Thử)' },
                { dir: 'left', dist: 15, pulses: watchSettings.atTurnPulses, st: 'Tại điểm rẽ!' },
              ];
              for (const s of steps) {
                const frame = buildVelaNavFrame({
                  telemetry: {
                    ...telemetry,
                    direction: s.dir,
                    distanceToNextTurnMeters: s.dist,
                    nextStreetName: s.st,
                  },
                  settings: watchSettings,
                  forceVibrationPulses: s.pulses,
                });
                await pushFrameToVelaWatch(frame, watchConnection, { force: true });
                await new Promise((r) => setTimeout(r, 1200));
              }
              if (watchConnection.miFitnessNotifFallback) {
                await runWatchVibrationDemo(watchSettings);
              }
            } finally {
              setTestingVib(false);
            }
          }}
        >
          <Text style={styles.primaryBlueBtnText}>
            {testingVib ? 'Đang rung thử...' : 'Rung thử trên đồng hồ'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.helperCaption}>
          Đồng hồ rung lần lượt: rẽ trái, rẽ phải, tại điểm rẽ.
        </Text>
      </>
    );
  };

  const renderWristSubPage = () => {
    const wrists: { key: WristMode; label: string }[] = [
      { key: 'normal', label: 'Thường' },
      { key: 'left', label: 'Tay trái' },
      { key: 'right', label: 'Tay phải' },
    ];
    return (
      <>
        <View style={styles.previewCenterBox}>
          <BandPreview settings={watchSettings} telemetry={telemetry} />
        </View>
        <View style={styles.groupCard}>
          <View style={styles.segmentContainer}>
            {wrists.map((w) => {
              const active = watchSettings.wristMode === w.key;
              return (
                <TouchableOpacity
                  key={w.key}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => updateWatchSettings({ wristMode: w.key })}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {w.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        <Text style={styles.helperCaption}>
          {watchSettings.wristMode === 'normal'
            ? 'Hiển thị dọc mặc định theo mặt đồng hồ.'
            : 'Chữ và bản đồ nằm ngang theo cổ tay, đọc thẳng khi tay đang cầm lái.'}
        </Text>
      </>
    );
  };

  const renderMapAndFontSubPage = () => {
    if (subPage === 'fontsize') {
      return (
        <>
          <View style={styles.previewCenterBox}>
            <BandPreview settings={watchSettings} telemetry={telemetry} />
          </View>
          <View style={styles.groupCard}>
            <View style={styles.segmentContainer}>
              {(['default', 'large'] as const).map((sz) => {
                const active = watchSettings.fontSize === sz;
                return (
                  <TouchableOpacity
                    key={sz}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => updateWatchSettings({ fontSize: sz })}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {sz === 'default' ? 'Mặc định' : 'Chữ lớn'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </>
      );
    }

    return (
      <>
        <View style={styles.previewCenterBox}>
          <BandPreview settings={watchSettings} telemetry={telemetry} />
        </View>
        <View style={styles.groupCard}>
          <Text style={[styles.switchTitle, { marginBottom: 10 }]}>Độ chi tiết</Text>
          <View style={styles.segmentContainer}>
            {(['sharp', 'standard'] as const).map((d) => {
              const active = watchSettings.mapDetail === d;
              return (
                <TouchableOpacity
                  key={d}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => updateWatchSettings({ mapDetail: d })}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {d === 'sharp' ? 'Sắc nét' : 'Tiêu chuẩn'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.switchTitle, { marginTop: 16, marginBottom: 10 }]}>Thu phóng</Text>
          <View style={styles.segmentContainer}>
            {(['near', 'medium', 'far'] as const).map((z) => {
              const active = watchSettings.mapZoom === z;
              return (
                <TouchableOpacity
                  key={z}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  onPress={() => updateWatchSettings({ mapZoom: z })}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {z === 'near' ? 'Gần' : z === 'medium' ? 'Vừa' : 'Xa'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Bar giống hệt ảnh mẫu */}
      <View style={styles.topHeader}>
        <TouchableOpacity style={styles.backCircle} onPress={handleBack}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.topTitle}>{pageTitles[subPage]}</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {subPage === 'root' && renderRoot()}
        {subPage === 'info' && renderInfoSubPage()}
        {subPage === 'speed' && renderSpeedSubPage()}
        {subPage === 'brightness' && renderBrightnessSubPage()}
        {subPage === 'vibration' && renderVibrationSubPage()}
        {subPage === 'wrist' && renderWristSubPage()}
        {(subPage === 'map' || subPage === 'fontsize') && renderMapAndFontSubPage()}
      </ScrollView>

      {/* Modal giải thích Tiết kiệm pin & Giơ tay xem đường giống ảnh 11 & 12 */}
      <Modal
        visible={infoModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {infoModal === 'battery' ? 'Tiết kiệm pin' : 'Giơ tay xem đường'}
              </Text>
              <TouchableOpacity style={styles.modalCloseCircle} onPress={() => setInfoModal(null)}>
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {infoModal === 'battery' ? (
              <Text style={styles.modalBody}>
                Khi dẫn đường, màn hình đồng hồ tự giảm tần suất bật sáng lúc còn xa chỗ rẽ, rồi
                sáng lại khi gần tới hoặc khi có cảnh báo tốc độ, camera.{'\n\n'}
                Bản đồ, chỉ dẫn và rung vẫn chạy như thường.{'\n\n'}
                Ngoài trời nắng, màn hình lúc giảm sáng có thể khó nhìn. Khi đó hãy tắt công tắc
                này.
              </Text>
            ) : (
              <Text style={styles.modalBody}>
                Lúc còn xa chỗ rẽ, màn hình đồng hồ tắt hẳn. Giơ tay lên là chỉ dẫn hiện lại. Gần
                tới chỗ rẽ, điện thoại bật sáng đồng hồ và đồng hồ rung như thường.{'\n\n'}
                Hãy bật Nâng tay để bật màn hình trong cài đặt của đồng hồ.
              </Text>
            )}

            <TouchableOpacity style={styles.modalActionBtn} onPress={() => setInfoModal(null)}>
              <Text style={styles.modalActionText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 14,
  },
  backCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1C1C1F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '800',
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 125,
  },
  previewCenterBox: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
  },
  verticalSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  leftWatchPane: {
    width: 156,
    alignItems: 'center',
  },
  rightMenuStack: {
    flex: 1,
    gap: 10,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginTop: 8,
  },
  menuCard: {
    backgroundColor: '#161618',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#25252B',
  },
  menuCardHalf: {
    width: '48.3%',
  },
  menuIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuCardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  menuCardSub: {
    color: '#A1A1AA',
    fontSize: 13,
    marginTop: 2,
  },
  switchCard: {
    marginTop: 12,
    backgroundColor: '#161618',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  switchTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
  betaBadge: {
    backgroundColor: '#45270F',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  betaText: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: '700',
  },
  resetCard: {
    marginTop: 12,
    backgroundColor: '#161618',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  resetText: {
    color: '#DC685A',
    fontSize: 17,
    fontWeight: '600',
  },
  groupCard: {
    marginTop: 14,
    backgroundColor: '#161618',
    borderRadius: 22,
    padding: 18,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  divider: {
    height: 1,
    backgroundColor: '#27272A',
    marginVertical: 10,
  },
  sectionHeader: {
    color: '#A1A1AA',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 18,
    marginLeft: 6,
  },
  helperCaption: {
    color: '#A1A1AA',
    fontSize: 14.5,
    lineHeight: 21,
    marginTop: 12,
    marginHorizontal: 6,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  roundStepBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#27272A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundStepText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '500',
  },
  stepValueText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
    minWidth: 58,
    textAlign: 'center',
  },
  calibTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calibSubText: {
    color: '#A1A1AA',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 4,
  },
  calibDesc: {
    color: '#A1A1AA',
    fontSize: 14.5,
    lineHeight: 21,
    marginTop: 14,
  },
  joinedStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#27272A',
    borderRadius: 14,
    height: 48,
  },
  joinedBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinedSep: {
    width: 1,
    height: 24,
    backgroundColor: '#52525B',
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#27272A',
    borderRadius: 22,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#52525B',
  },
  segmentText: {
    color: '#A1A1AA',
    fontSize: 15,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  brightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brightBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: '#3F3F46',
    borderRadius: 3,
    overflow: 'hidden',
  },
  brightBarFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
  },
  brightPercentText: {
    color: '#A1A1AA',
    fontSize: 16,
    fontWeight: '600',
    width: 46,
    textAlign: 'right',
  },
  presetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#27272A',
  },
  presetChipActive: {
    backgroundColor: '#2563EB',
  },
  presetChipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  pulseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  pulseLabel: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '500',
    lineHeight: 22,
  },
  primaryBlueBtn: {
    marginTop: 16,
    backgroundColor: '#2563EB',
    borderRadius: 26,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryBlueBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#1E1E22',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: '#323238',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  modalCloseCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#2E2E34',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    color: '#E4E4E7',
    fontSize: 16,
    lineHeight: 24,
  },
  modalActionBtn: {
    alignSelf: 'flex-end',
    marginTop: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  modalActionText: {
    color: '#60A5FA',
    fontSize: 17,
    fontWeight: '700',
  },
});
