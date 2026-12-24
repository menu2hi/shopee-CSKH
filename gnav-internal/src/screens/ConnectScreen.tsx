import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppContext } from '../context/AppContext';
import { BandPreview } from '../components/BandPreview';
import {
  initWatchNotifications,
  pickAndParseMiFitnessLogZip,
  pushNavigationToWatch,
} from '../services/watchBridgeService';
import {
  buildVelaNavFrame,
  pushFrameToVelaWatch,
} from '../services/velaMapPayloadService';
import { isXiaomiNativeInterconnectAvailable } from '../../modules/xiaomi-wear-bridge';

export const ConnectScreen: React.FC = () => {
  const { watchSettings, watchConnection, updateWatchConnection, telemetry } = useAppContext();
  const [guideVisible, setGuideVisible] = useState(false);
  const [renameVisible, setRenameVisible] = useState(false);
  const [tempDeviceName, setTempDeviceName] = useState(watchConnection.deviceName);
  const [relayDraft, setRelayDraft] = useState(watchConnection.velaRelayUrl);
  const [pinDraft, setPinDraft] = useState(watchConnection.velaPinCode);
  const [parsingZip, setParsingZip] = useState(false);
  const [sendingMap, setSendingMap] = useState(false);

  const nativeBleReady = isXiaomiNativeInterconnectAvailable();

  const handleSaveRelayConfig = () => {
    const cleanUrl = relayDraft.trim().replace(/\/+$/, '');
    const cleanPin = pinDraft.trim() || '8899';
    updateWatchConnection({
      velaRelayUrl: cleanUrl,
      velaPinCode: cleanPin,
    });
    Alert.alert(
      'Đã lưu cấu hình Bản đồ đồng hồ',
      `Mã PIN ghép đôi: ${cleanPin}\nRelay URL: ${cleanUrl || '(Chỉ dùng BLE Interconnect)'}\n\nTrên đồng hồ Xiaomi Smart Band 9: mở app Gnavi → chạm đúp màn hình → chỉnh đúng PIN ${cleanPin}.`
    );
  };

  const handlePushSampleMapToWatch = async () => {
    setSendingMap(true);
    try {
      const cleanUrl = relayDraft.trim().replace(/\/+$/, '');
      const cleanPin = pinDraft.trim() || '8899';
      const activeConn = {
        ...watchConnection,
        velaRelayUrl: cleanUrl,
        velaPinCode: cleanPin,
      };
      updateWatchConnection({
        velaRelayUrl: cleanUrl,
        velaPinCode: cleanPin,
      });

      const sampleFrame = buildVelaNavFrame({
        telemetry,
        settings: watchSettings,
        forceVibrationPulses: 1,
      });

      const res = await pushFrameToVelaWatch(sampleFrame, activeConn, { force: true });

      if (watchConnection.miFitnessNotifFallback) {
        await initWatchNotifications();
        await pushNavigationToWatch(telemetry, watchSettings, {
          force: true,
          customAlert: `⬅️ 120 m • Lê Thánh Tôn`,
        });
      }

      if (res.sentBle || res.sentRelay) {
        updateWatchConnection({
          connected: true,
          lastSyncedAt: new Date().toLocaleTimeString('vi-VN'),
        });
        Alert.alert(
          'Đã đẩy Bản đồ lên Gnavi 222!',
          `Truyền thành công (${res.sentBle ? 'BLE Interconnect' : 'Vela Map Relay'}).\nĐồng hồ Xiaomi Smart Band 9 sẽ vẽ ngay khúc cua 120 m • Lê Thánh Tôn và rung 1 nhịp!`
        );
      } else {
        Alert.alert(
          'Chưa kết nối tới Relay / BLE',
          `Không gửi được tới ${cleanUrl || 'Relay Server'}.\n\n• Nếu test tại nhà: hãy chạy "node local-lan-relay.js" trên máy tính và nhập đúng IP Wi-Fi của máy tính.\n• Nếu đi ngoài đường 4G/5G: deploy file cloudflare-worker.js miễn phí và dán link https://...workers.dev vào ô URL.`
        );
      }
    } finally {
      setSendingMap(false);
    }
  };

  const handleImportWearableLog = async () => {
    if (Platform.OS === 'ios') {
      Alert.alert(
        'Lưu ý trên iOS',
        'iPhone không dùng thư mục /Download/wearablelog. Trên iOS bạn chỉ cần dùng Relay URL + PIN 4 số bên dưới là bản đồ chạy mượt 100% trên Xiaomi Smart Band 9!'
      );
    }

    setParsingZip(true);
    try {
      const parsed = await pickAndParseMiFitnessLogZip();
      if (!parsed) return;

      updateWatchConnection({
        deviceName: parsed.deviceName,
        modelCode: parsed.modelCode,
        macAddress: parsed.macAddress,
        did: parsed.did,
        authKey: parsed.authKey,
        connected: true,
        lastSyncedAt: new Date().toLocaleTimeString('vi-VN'),
      });

      Alert.alert(
        'Đọc wearablelog thành công!',
        `Thiết bị: ${parsed.deviceName}\nMã model: ${parsed.modelCode}\nMAC: ${parsed.macAddress}\nAuthKey: ${
          parsed.authKey.length > 12
            ? `${parsed.authKey.slice(0, 8)}...${parsed.authKey.slice(-6)}`
            : parsed.authKey
        }`
      );
    } catch (err: any) {
      Alert.alert(
        'Không thể đọc file .zip',
        err?.message || 'Hãy chọn đúng file .zip trong thư mục Download/wearablelog.'
      );
    } finally {
      setParsingZip(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.subTopLabel}>Điện thoại và đồng hồ</Text>

      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.deviceName}>{watchConnection.deviceName}</Text>
          <Text
            style={[
              styles.statusLine,
              { color: watchConnection.connected ? '#22C55E' : '#A1A1AA' },
            ]}
          >
            {watchConnection.connected
              ? `Sẵn sàng truyền Bản đồ${
                  watchConnection.lastSyncedAt ? ` · ${watchConnection.lastSyncedAt}` : ''
                }`
              : 'Đang kết nối...'}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.moreBtn}
          onPress={() => {
            setTempDeviceName(watchConnection.deviceName);
            setRenameVisible(true);
          }}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Banner trạng thái giống ảnh 17 */}
      <View style={styles.bannerBox}>
        <Text style={styles.bannerText}>
          Cài gói Gnavi 222 (.rpk) lên {watchConnection.deviceName} qua AstroBox để hiển thị trực
          tiếp bản đồ đường đi, biển giới hạn tốc độ, camera và xoay ngang cổ tay.
        </Text>
      </View>

      {/* Khu vực đồng hồ + Card Phần mềm Gnavi 222 giống hệt ảnh 17 */}
      <View style={styles.watchRow}>
        <View style={styles.watchCol}>
          <BandPreview settings={watchSettings} telemetry={telemetry} forceVertical scale={0.93} />
        </View>

        <View style={styles.softwareCol}>
          <View style={styles.softwareCard}>
            <View style={styles.gearCircle}>
              <Ionicons name="settings-outline" size={22} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.softwareLabel}>Phần mềm</Text>
              <Text style={styles.softwareVer}>{watchConnection.firmwareVersion}</Text>
              <Text style={styles.keyTag}>
                {nativeBleReady ? 'BLE Interconnect: Sẵn sàng' : `PIN ghép đôi: ${watchConnection.velaPinCode}`}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* CẤU HÌNH TRUYỀN BẢN ĐỒ VECTOR LÊN ĐỒNG HỒ GNAVI 222 (.RPK) */}
      <View style={styles.velaConfigCard}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.cardMainTitle}>Bản đồ trực tiếp trên đồng hồ</Text>
            <Text style={styles.cardSubHint}>
              Truyền đường đi vector, tốc độ & camera sang app Gnavi (.rpk) trên Band 9
            </Text>
          </View>
          <Switch
            value={watchConnection.velaMapEnabled}
            onValueChange={(v) => updateWatchConnection({ velaMapEnabled: v })}
            trackColor={{ false: '#3F3F46', true: '#3B82F6' }}
            thumbColor="#FFFFFF"
          />
        </View>

        {watchConnection.velaMapEnabled && (
          <View style={{ marginTop: 14 }}>
            <View style={styles.pinAndUrlRow}>
              <View style={{ width: 92 }}>
                <Text style={styles.inputLabel}>Mã PIN</Text>
                <TextInput
                  style={[styles.input, { textAlign: 'center', fontWeight: '800', color: '#FDE047' }]}
                  value={pinDraft}
                  onChangeText={setPinDraft}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="8899"
                  placeholderTextColor="#71717A"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>URL Relay (LAN hoặc Cloudflare Worker)</Text>
                <TextInput
                  style={styles.input}
                  value={relayDraft}
                  onChangeText={setRelayDraft}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="https://gnav-vela-relay...workers.dev"
                  placeholderTextColor="#71717A"
                />
              </View>
            </View>

            <View style={styles.btnPairRow}>
              <TouchableOpacity style={styles.saveRelayBtn} onPress={handleSaveRelayConfig}>
                <Text style={styles.saveRelayText}>Lưu PIN & URL</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.testMapBtn, sendingMap && { opacity: 0.6 }]}
                disabled={sendingMap}
                onPress={handlePushSampleMapToWatch}
              >
                <Ionicons name="map-outline" size={17} color="#FFFFFF" />
                <Text style={styles.testMapText}>
                  {sendingMap ? 'Đang gửi...' : 'Gửi Bản đồ thử'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={[styles.divider, { marginVertical: 14 }]} />

        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={styles.actionItemText}>Gửi kèm Thông báo chữ Mi Fitness</Text>
            <Text style={styles.cardSubHint}>
              Nên TẮT khi đang mở app Gnavi trên đồng hồ để thông báo không che bản đồ
            </Text>
          </View>
          <Switch
            value={watchConnection.miFitnessNotifFallback}
            onValueChange={(v) => updateWatchConnection({ miFitnessNotifFallback: v })}
            trackColor={{ false: '#3F3F46', true: '#3B82F6' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      {/* Danh sách thao tác giống ảnh 17 */}
      <View style={styles.actionListCard}>
        <TouchableOpacity style={styles.actionItem} onPress={handlePushSampleMapToWatch}>
          <Ionicons name="link-outline" size={24} color="#60A5FA" />
          <Text style={styles.actionItemText}>Kiểm tra kết nối</Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.actionItem}
          disabled={parsingZip}
          onPress={handleImportWearableLog}
        >
          <MaterialCommunityIcons name="folder-zip-outline" size={24} color="#60A5FA" />
          <View style={{ flex: 1 }}>
            <Text style={styles.actionItemText}>
              {parsingZip ? 'Đang đọc wearablelog...' : 'Nạp file .zip từ wearablelog'}
            </Text>
            <Text style={styles.actionItemSub}>
              Lấy MAC & AuthKey từ /Download/wearablelog
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.actionItem}
          onPress={() => {
            setTempDeviceName(watchConnection.deviceName);
            setRenameVisible(true);
          }}
        >
          <Ionicons name="watch-outline" size={24} color="#60A5FA" />
          <Text style={styles.actionItemText}>Kết nối đồng hồ khác</Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity style={styles.actionItem} onPress={() => setGuideVisible(true)}>
          <Ionicons name="help-circle-outline" size={24} color="#60A5FA" />
          <Text style={[styles.actionItemText, { flex: 1 }]}>Hướng dẫn cài Gnavi (.rpk) lên Band 9</Text>
          <Ionicons name="chevron-forward" size={18} color="#71717A" />
        </TouchableOpacity>
      </View>

      {/* Modal Hướng dẫn cài Gnavi .rpk */}
      <Modal
        visible={guideVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setGuideVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Cách đưa Bản đồ lên Smart Band 9</Text>
            <Text style={styles.modalBody}>
              1. Mở thư mục "gnavi-band9-vela" bằng công cụ Xiaomi Vela AIoT-IDE → bấm Package để
              xuất file "com.internal.gnav.rpk".{'\n\n'}
              2. Dùng app AstroBox (trên điện thoại Android/iOS) kết nối với Xiaomi Smart Band 9 →
              chọn Install .rpk → đẩy file .rpk lên đồng hồ.{'\n\n'}
              3. Mở app "Gnavi" vừa hiện trong menu của Band 9. Chạm đúp màn hình đồng hồ để xem
              Mã PIN (mặc định 8899) hoặc bật "Chạy Demo Bản đồ" ngay trên cổ tay.{'\n\n'}
              4. Chạy relay server (local-lan-relay.js hoặc Cloudflare Worker miễn phí), nhập đúng
              URL + PIN 8899 ở trên rồi bấm "Gửi Bản đồ thử"!
            </Text>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setGuideVisible(false)}>
              <Text style={styles.closeBtnText}>Đã hiểu</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal Đổi tên đồng hồ */}
      <Modal
        visible={renameVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Chọn / Đổi tên đồng hồ</Text>
            <TextInput
              style={styles.input}
              value={tempDeviceName}
              onChangeText={setTempDeviceName}
              placeholder="Ví dụ: Xiaomi Smart Band 9"
              placeholderTextColor="#71717A"
            />
            <View style={styles.presetRow}>
              {['Xiaomi Smart Band 9', 'Xiaomi Smart Band 9 Pro', 'Redmi Watch 5'].map((preset) => (
                <TouchableOpacity
                  key={preset}
                  style={styles.presetChip}
                  onPress={() => setTempDeviceName(preset)}
                >
                  <Text style={styles.presetChipText}>{preset}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalBtnRow}>
              <TouchableOpacity onPress={() => setRenameVisible(false)}>
                <Text style={[styles.closeBtnText, { color: '#A1A1AA' }]}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (tempDeviceName.trim()) {
                    updateWatchConnection({ deviceName: tempDeviceName.trim() });
                  }
                  setRenameVisible(false);
                }}
              >
                <Text style={styles.closeBtnText}>Lưu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 120,
  },
  subTopLabel: {
    color: '#52525B',
    fontSize: 15,
    fontWeight: '600',
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  deviceName: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
  },
  statusLine: {
    fontSize: 15,
    marginTop: 3,
    fontWeight: '500',
  },
  moreBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#52525B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerBox: {
    marginTop: 16,
    backgroundColor: '#161618',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#25252A',
  },
  bannerText: {
    color: '#E4E4E7',
    fontSize: 15,
    lineHeight: 22,
  },
  watchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 16,
  },
  watchCol: {
    width: 160,
    alignItems: 'center',
  },
  softwareCol: {
    flex: 1,
  },
  softwareCard: {
    backgroundColor: '#161618',
    borderRadius: 22,
    padding: 18,
    minHeight: 165,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#25252A',
  },
  gearCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#52525B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  softwareLabel: {
    color: '#A1A1AA',
    fontSize: 15,
    marginTop: 16,
  },
  softwareVer: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '800',
    marginTop: 2,
  },
  keyTag: {
    color: '#60A5FA',
    fontSize: 12.5,
    marginTop: 4,
    fontWeight: '600',
  },
  velaConfigCard: {
    marginTop: 18,
    backgroundColor: '#161618',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2563EB',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardMainTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  cardSubHint: {
    color: '#A1A1AA',
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
  },
  pinAndUrlRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputLabel: {
    color: '#A1A1AA',
    fontSize: 12,
    marginBottom: 5,
    fontWeight: '600',
  },
  btnPairRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  saveRelayBtn: {
    flex: 1,
    backgroundColor: '#27272A',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveRelayText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  testMapBtn: {
    flex: 1.2,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  testMapText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  actionListCard: {
    marginTop: 16,
    backgroundColor: '#161618',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#25252A',
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
  },
  actionItemText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  actionItemSub: {
    color: '#A1A1AA',
    fontSize: 12.5,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#27272A',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#1E1E22',
    borderRadius: 26,
    padding: 22,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 12,
  },
  modalBody: {
    color: '#E4E4E7',
    fontSize: 15,
    lineHeight: 23,
  },
  closeBtn: {
    alignSelf: 'flex-end',
    marginTop: 18,
  },
  closeBtnText: {
    color: '#60A5FA',
    fontSize: 16.5,
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#27272A',
    color: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  presetChip: {
    backgroundColor: '#27272A',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  presetChipText: {
    color: '#D4D4D8',
    fontSize: 12.5,
  },
  modalBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 24,
    marginTop: 18,
  },
});
