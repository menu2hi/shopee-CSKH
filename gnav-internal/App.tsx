import React, { useState } from 'react';
import {
  Platform,
  SafeAreaView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { AppProvider } from './src/context/AppContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { CustomizeScreen } from './src/screens/CustomizeScreen';
import { ConnectScreen } from './src/screens/ConnectScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { NavigationMapScreen } from './src/screens/NavigationMapScreen';

type ActiveTab = 'home' | 'connect' | 'settings';
type OverlayRoute =
  | null
  | { name: 'customize' }
  | { name: 'map'; autoFocusSearch?: boolean; hudOnlyMode?: boolean };

function MainShell() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [overlay, setOverlay] = useState<OverlayRoute>(null);

  if (overlay?.name === 'map') {
    return (
      <SafeAreaView style={styles.safeRoot}>
        <StatusBar style="light" />
        <NavigationMapScreen
          autoFocusSearch={overlay.autoFocusSearch}
          initialHudMode={overlay.hudOnlyMode}
          onClose={() => setOverlay(null)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeRoot}>
      <StatusBar style="light" />

      <View style={styles.body}>
        {overlay?.name === 'customize' ? (
          <CustomizeScreen onBackToHome={() => setOverlay(null)} />
        ) : activeTab === 'home' ? (
          <HomeScreen
            onOpenCustomize={() => setOverlay({ name: 'customize' })}
            onOpenConnect={() => setActiveTab('connect')}
            onOpenMap={(autoFocusSearch, hudOnlyMode) =>
              setOverlay({ name: 'map', autoFocusSearch, hudOnlyMode })
            }
          />
        ) : activeTab === 'connect' ? (
          <ConnectScreen />
        ) : (
          <SettingsScreen onOpenCustomize={() => setOverlay({ name: 'customize' })} />
        )}
      </View>

      {/* Thanh Bottom Navigation dạng viên thuốc kính mờ giống hệt 17 ảnh mẫu */}
      <View style={styles.bottomBarWrap}>
        <View style={styles.bottomPillBar}>
          <TouchableOpacity
            style={[
              styles.tabItem,
              activeTab === 'home' && overlay === null && styles.tabItemActive,
            ]}
            onPress={() => {
              setOverlay(null);
              setActiveTab('home');
            }}
          >
            <Ionicons
              name={activeTab === 'home' && overlay === null ? 'home' : 'home-outline'}
              size={22}
              color={activeTab === 'home' && overlay === null ? '#3B82F6' : '#A1A1AA'}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'home' && overlay === null && styles.tabLabelActive,
              ]}
            >
              Trang chủ
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabItem,
              activeTab === 'connect' && overlay === null && styles.tabItemActive,
            ]}
            onPress={() => {
              setOverlay(null);
              setActiveTab('connect');
            }}
          >
            <MaterialCommunityIcons
              name="cellphone-wireless"
              size={22}
              color={activeTab === 'connect' && overlay === null ? '#3B82F6' : '#A1A1AA'}
            />
            <Text
              style={[
                styles.tabLabel,
                activeTab === 'connect' && overlay === null && styles.tabLabelActive,
              ]}
            >
              Kết nối
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabItem,
              (activeTab === 'settings' || overlay?.name === 'customize') && styles.tabItemActive,
            ]}
            onPress={() => {
              setOverlay(null);
              setActiveTab('settings');
            }}
          >
            <Ionicons
              name={
                activeTab === 'settings' || overlay?.name === 'customize'
                  ? 'settings'
                  : 'settings-outline'
              }
              size={22}
              color={
                activeTab === 'settings' || overlay?.name === 'customize' ? '#3B82F6' : '#A1A1AA'
              }
            />
            <Text
              style={[
                styles.tabLabel,
                (activeTab === 'settings' || overlay?.name === 'customize') &&
                  styles.tabLabelActive,
              ]}
            >
              Cài đặt
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: '#000000',
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0,
  },
  body: {
    flex: 1,
  },
  bottomBarWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: Platform.OS === 'ios' ? 20 : 14,
  },
  bottomPillBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(24,24,28,0.94)',
    borderRadius: 36,
    padding: 6,
    borderWidth: 1,
    borderColor: 'rgba(82,82,91,0.55)',
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 12,
    elevation: 10,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabItemActive: {
    backgroundColor: '#27272E',
  },
  tabLabel: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: '#3B82F6',
    fontWeight: '700',
  },
});
