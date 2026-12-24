import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppContext } from '../context/AppContext';
import { speakVietnamese } from '../services/voiceService';

interface SettingsScreenProps {
  onOpenCustomize: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onOpenCustomize }) => {
  const { preferences, updatePreferences } = useAppContext();
  const [apiKeyDraft, setApiKeyDraft] = useState(preferences.googleMapsApiKey);

  const handleSaveApiKey = () => {
    const clean = apiKeyDraft.trim();
    updatePreferences({
      googleMapsApiKey: clean,
      mapProvider: clean ? 'google' : 'osm',
    });
    Alert.alert(
      'Đã lưu cấu hình bản đồ',
      clean
        ? 'Ứng dụng sẽ ưu tiên dùng Google Maps Directions & Geocoding API (dùng cá nhân 2–3 lần/tháng nằm gọn trong hạn mức miễn phí).'
        : 'Đang dùng OpenStreetMap + OSRM miễn phí 100%, không cần API Key.'
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageTitle}>Cài đặt</Text>

      {/* Lối tắt sang Tùy chỉnh giao diện đồng hồ */}
      <TouchableOpacity style={styles.shortcutCard} onPress={onOpenCustomize}>
        <View style={styles.shortcutLeft}>
          <View style={[styles.iconCircle, { backgroundColor: '#2563EB' }]}>
            <Ionicons name="watch-outline" size={22} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.cardTitle}>Tùy chỉnh giao diện đồng hồ</Text>
            <Text style={styles.cardSub}>Bản đồ, Tốc độ, Độ sáng, Rung, Tay đeo</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#71717A" />
      </TouchableOpacity>

      {/* Giọng nói tiếng Việt */}
      <Text style={styles.sectionLabel}>Dẫn đường giọng nói</Text>
      <View style={styles.groupCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.rowTitle}>Giọng nói tiếng Việt (vi-VN)</Text>
          <Switch
            value={preferences.voiceEnabled}
            onValueChange={(v) => updatePreferences({ voiceEnabled: v })}
            trackColor={{ false: '#3F3F46', true: '#60A5FA' }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.divider} />

        <Text style={[styles.rowTitle, { marginBottom: 10 }]}>Tốc độ đọc</Text>
        <View style={styles.segmentRow}>
          {[
            { rate: 0.9, label: 'Chậm' },
            { rate: 1.0, label: 'Chuẩn' },
            { rate: 1.15, label: 'Nhanh' },
          ].map((opt) => {
            const active = Math.abs(preferences.voiceRate - opt.rate) < 0.05;
            return (
              <TouchableOpacity
                key={opt.label}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                onPress={() => updatePreferences({ voiceRate: opt.rate })}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={styles.outlineBtn}
          onPress={() =>
            speakVietnamese(
              'Còn hai trăm mét nữa, rẽ trái vào đường Lê Thánh Tôn. Chú ý giới hạn tốc độ năm mươi ki lô mét trên giờ.',
              { rate: preferences.voiceRate, force: true }
            )
          }
        >
          <Ionicons name="volume-high-outline" size={19} color="#60A5FA" />
          <Text style={styles.outlineBtnText}>Nghe thử giọng nói tiếng Việt</Text>
        </TouchableOpacity>
      </View>

      {/* Nguồn dữ liệu bản đồ */}
      <Text style={styles.sectionLabel}>Nguồn dữ liệu bản đồ & tìm đường</Text>
      <View style={styles.groupCard}>
        <View style={styles.segmentRow}>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              preferences.mapProvider === 'osm' && styles.segmentBtnActive,
            ]}
            onPress={() => updatePreferences({ mapProvider: 'osm' })}
          >
            <Text
              style={[
                styles.segmentText,
                preferences.mapProvider === 'osm' && styles.segmentTextActive,
              ]}
            >
              OSM + OSRM (Free)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.segmentBtn,
              preferences.mapProvider === 'google' && styles.segmentBtnActive,
            ]}
            onPress={() => updatePreferences({ mapProvider: 'google' })}
          >
            <Text
              style={[
                styles.segmentText,
                preferences.mapProvider === 'google' && styles.segmentTextActive,
              ]}
            >
              Google Maps API
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.helperText}>
          • Mặc định OSM + OSRM + Overpass hoạt động miễn phí 100% không cần thẻ hay key.{'\n'}
          • Nếu bạn có Google Maps API Key cá nhân (dùng 2–3 lần/tháng hoàn toàn 0đ), dán vào bên
          dưới để tìm số nhà/hẻm Việt Nam chính xác nhất:
        </Text>

        <TextInput
          style={styles.apiInput}
          value={apiKeyDraft}
          onChangeText={setApiKeyDraft}
          placeholder="AIzaSy... (Tùy chọn - để trống nếu dùng OSM)"
          placeholderTextColor="#71717A"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TouchableOpacity style={styles.saveBtn} onPress={handleSaveApiKey}>
          <Text style={styles.saveBtnText}>Lưu cấu hình bản đồ</Text>
        </TouchableOpacity>
      </View>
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
  pageTitle: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '800',
    marginBottom: 16,
  },
  shortcutCard: {
    backgroundColor: '#161618',
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#25252A',
  },
  shortcutLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '700',
  },
  cardSub: {
    color: '#A1A1AA',
    fontSize: 13,
    marginTop: 2,
  },
  sectionLabel: {
    color: '#A1A1AA',
    fontSize: 14.5,
    fontWeight: '600',
    marginTop: 20,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    backgroundColor: '#161618',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#25252A',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: '#27272A',
    marginVertical: 14,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#27272A',
    borderRadius: 18,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 14,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#52525B',
  },
  segmentText: {
    color: '#A1A1AA',
    fontSize: 14,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  outlineBtn: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#2563EB',
    borderRadius: 16,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  outlineBtnText: {
    color: '#60A5FA',
    fontSize: 15,
    fontWeight: '700',
  },
  helperText: {
    color: '#A1A1AA',
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 12,
  },
  apiInput: {
    marginTop: 12,
    backgroundColor: '#27272A',
    color: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
  },
  saveBtn: {
    marginTop: 12,
    backgroundColor: '#2563EB',
    borderRadius: 16,
    paddingVertical: 13,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
});
