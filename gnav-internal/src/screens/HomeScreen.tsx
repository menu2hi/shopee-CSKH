import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppContext } from '../context/AppContext';
import { BandPreview } from '../components/BandPreview';
import { pushNavigationToWatch, initWatchNotifications } from '../services/watchBridgeService';

interface HomeScreenProps {
  onOpenCustomize: () => void;
  onOpenMap: (autoFocusSearch?: boolean, hudOnlyMode?: boolean) => void;
  onOpenConnect: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenCustomize,
  onOpenMap,
  onOpenConnect,
}) => {
  const { watchSettings, updateWatchSettings, watchConnection, telemetry } = useAppContext();
  const [locationStatusText, setLocationStatusText] = useState<string>('Đang kiểm tra quyền vị trí...');
  const [hasLocationPerm, setHasLocationPerm] = useState<boolean>(false);

  const checkOrRequestLocation = async (shouldPrompt: boolean) => {
    try {
      const current = await Location.getForegroundPermissionsAsync();
      let granted = current.granted;
      if (!granted && shouldPrompt) {
        const req = await Location.requestForegroundPermissionsAsync();
        granted = req.granted;
      }
      setHasLocationPerm(granted);
      if (granted) {
        const pos = await Location.getLastKnownPositionAsync();
        if (pos) {
          setLocationStatusText(
            `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)} · Sẵn sàng GPS`
          );
        } else {
          setLocationStatusText('Đã cấp quyền GPS · Sẵn sàng dẫn đường');
        }
      } else {
        setLocationStatusText('Cần quyền truy cập vị trí (chạm để bật)');
      }
    } catch {
      setLocationStatusText('Cần quyền truy cập vị trí');
    }
  };

  useEffect(() => {
    checkOrRequestLocation(false);
  }, []);

  const handleTestGoogleTextNav = async () => {
    const ok = await initWatchNotifications();
    if (!ok) {
      Alert.alert(
        'Cần quyền thông báo',
        'Hãy bật quyền Thông báo cho GNav Nội Bộ và bật mục Thông báo ứng dụng trong Mi Fitness.'
      );
      return;
    }
    await pushNavigationToWatch(telemetry, watchSettings, {
      force: true,
      customAlert: '⬅️ 120 m • Rẽ trái vào Lê Thánh Tôn',
    });
    Alert.alert(
      'Đã gửi chỉ dẫn dạng chữ',
      'Một thông báo chỉ đường vừa được đẩy đi. Nếu Mi Fitness đã bật thông báo cho GNav Nội Bộ, Xiaomi Smart Band 9 sẽ rung và hiển thị ngay.'
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header giống ảnh 16 */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.brandTitle}>G Navigation</Text>
          <View style={styles.giftBadgeRow}>
            <View style={styles.internalPill}>
              <MaterialCommunityIcons name="shield-check" size={14} color="#FFFFFF" />
              <Text style={styles.internalPillText}>Bản Nội Bộ</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.statusTouch} onPress={onOpenConnect}>
          <View style={styles.bellWrap}>
            <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
            <View
              style={[
                styles.statusDot,
                { backgroundColor: watchConnection.connected ? '#22C55E' : '#F59E0B' },
              ]}
            />
          </View>
          <Text style={styles.connStatusText}>
            {watchConnection.connected ? 'Đã sẵn sàng' : 'Đang kết nối...'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tên đồng hồ */}
      <Text style={styles.deviceTitle}>{watchConnection.deviceName}</Text>

      {/* Khu vực Đồng hồ bên trái + 2 Card bên phải */}
      <View style={styles.heroGrid}>
        <View style={styles.watchCol}>
          <BandPreview settings={watchSettings} telemetry={telemetry} forceVertical scale={0.95} />
        </View>

        <View style={styles.rightCardsCol}>
          <TouchableOpacity
            style={styles.actionCard}
            activeOpacity={0.8}
            onPress={onOpenCustomize}
          >
            <View style={styles.cardTopRow}>
              <View style={[styles.iconCircle, { backgroundColor: '#D97706' }]}>
                <MaterialCommunityIcons name="brush-variant" size={22} color="#FFFFFF" />
              </View>
              <Ionicons name="chevron-forward" size={18} color="#71717A" />
            </View>
            <Text style={styles.actionCardTitle}>Tùy chỉnh giao diện</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            activeOpacity={0.8}
            onPress={() => onOpenMap(false, false)}
          >
            <View style={styles.cardTopRow}>
              <View style={[styles.iconCircle, { backgroundColor: '#2563EB' }]}>
                <Ionicons name="grid-outline" size={21} color="#FFFFFF" />
              </View>
              <Ionicons name="chevron-forward" size={18} color="#71717A" />
            </View>
            <Text style={styles.actionCardTitle}>Mở Bản đồ & Dẫn đường</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Công tắc HUD khi không dẫn đường */}
      <View style={styles.hudRowCard}>
        <View style={styles.hudLeft}>
          <Text style={styles.hudTitle}>HUD khi không dẫn đường</Text>
          <TouchableOpacity
            onPress={() =>
              Alert.alert(
                'HUD khi không dẫn đường',
                'Khi bật, bạn có thể xem trực tiếp tốc độ GPS hiện tại, biển giới hạn tốc độ và cảnh báo camera ngay cả khi chưa chọn điểm đến.'
              )
            }
          >
            <Ionicons name="alert-circle-outline" size={20} color="#3B82F6" />
          </TouchableOpacity>
        </View>
        <Switch
          value={watchSettings.hudWhenIdle}
          onValueChange={(val) => {
            updateWatchSettings({ hudWhenIdle: val });
            if (val) {
              onOpenMap(false, true);
            }
          }}
          trackColor={{ false: '#3F3F46', true: '#3B82F6' }}
          thumbColor="#FFFFFF"
        />
      </View>

      {/* Khung Tìm kiếm: Bạn muốn đi đâu? */}
      <View style={styles.searchCard}>
        <TouchableOpacity
          style={styles.searchBarBtn}
          activeOpacity={0.85}
          onPress={() => onOpenMap(true, false)}
        >
          <Ionicons name="search" size={20} color="#A1A1AA" />
          <Text style={styles.searchPlaceholder}>Bạn muốn đi đâu?</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.currentLocRow}
          onPress={() => checkOrRequestLocation(true)}
        >
          <Ionicons
            name={hasLocationPerm ? 'location' : 'location-outline'}
            size={20}
            color={hasLocationPerm ? '#3B82F6' : '#A1A1AA'}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.currentLocTitle}>Vị trí hiện tại</Text>
            <Text style={styles.currentLocSub}>{locationStatusText}</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Hàng 2 tiện ích bên dưới giống ảnh 16 */}
      <View style={styles.bottomGrid}>
        <TouchableOpacity
          style={styles.bottomFeatureCard}
          activeOpacity={0.8}
          onPress={() =>
            Alert.alert(
              'Cuộc gọi và tin nhắn',
              'Trong ứng dụng Mi Fitness → Thiết bị → Thông báo ứng dụng: Hãy bật Zalo, Messenger, Điện thoại và GNav Nội Bộ để đồng hồ hiển thị tên người gọi và chỉ dẫn rẽ.'
            )
          }
        >
          <View style={styles.cardTopRow}>
            <View style={[styles.iconCircle, { backgroundColor: '#22C55E' }]}>
              <Ionicons name="call-outline" size={20} color="#FFFFFF" />
            </View>
            <Ionicons name="chevron-forward" size={18} color="#71717A" />
          </View>
          <Text style={styles.bottomCardTitle}>Cuộc gọi và tin nhắn</Text>
          <Text style={styles.bottomCardSub}>Đồng bộ qua Mi Fitness</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.bottomFeatureCard}
          activeOpacity={0.8}
          onPress={handleTestGoogleTextNav}
        >
          <View style={styles.cardTopRow}>
            <View style={[styles.iconCircle, { backgroundColor: '#27272A' }]}>
              <Ionicons name="logo-google" size={20} color="#60A5FA" />
            </View>
            <Ionicons name="chevron-forward" size={18} color="#71717A" />
          </View>
          <Text style={styles.bottomCardTitle}>Điều hướng dạng chữ</Text>
          <Text style={styles.bottomCardSub}>Chạm để bắn thử lên đồng hồ</Text>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  giftBadgeRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  internalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E11D48',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  internalPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  statusTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  bellWrap: {
    position: 'relative',
  },
  statusDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#000000',
  },
  connStatusText: {
    color: '#A1A1AA',
    fontSize: 15,
    fontWeight: '500',
  },
  deviceTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
    marginTop: 18,
    marginBottom: 12,
  },
  heroGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  watchCol: {
    width: 160,
    alignItems: 'center',
  },
  rightCardsCol: {
    flex: 1,
    gap: 14,
  },
  actionCard: {
    backgroundColor: '#161618',
    borderRadius: 22,
    padding: 16,
    height: 166,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#232329',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCardTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  hudRowCard: {
    marginTop: 16,
    backgroundColor: '#161618',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#232329',
  },
  hudLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 10,
  },
  hudTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  searchCard: {
    marginTop: 14,
    backgroundColor: '#161618',
    borderRadius: 22,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: '#232329',
  },
  searchBarBtn: {
    backgroundColor: '#27272A',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchPlaceholder: {
    color: '#A1A1AA',
    fontSize: 17,
    fontWeight: '500',
  },
  currentLocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
  },
  currentLocTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  currentLocSub: {
    color: '#A1A1AA',
    fontSize: 13.5,
    marginTop: 2,
  },
  bottomGrid: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 12,
  },
  bottomFeatureCard: {
    flex: 1,
    backgroundColor: '#161618',
    borderRadius: 22,
    padding: 16,
    minHeight: 150,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#232329',
  },
  bottomCardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 14,
  },
  bottomCardSub: {
    color: '#A1A1AA',
    fontSize: 12.5,
    marginTop: 4,
  },
});
