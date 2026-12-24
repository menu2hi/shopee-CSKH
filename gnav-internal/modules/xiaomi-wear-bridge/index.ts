import { Platform } from 'react-native';

let NativeBridge: any = null;
if (Platform.OS === 'android') {
  try {
    const { requireOptionalNativeModule } = require('expo-modules-core');
    NativeBridge = requireOptionalNativeModule('XiaomiWearBridge');
  } catch {
    NativeBridge = null;
  }
}

export function isXiaomiNativeInterconnectAvailable(): boolean {
  try {
    return !!NativeBridge?.isSdkAvailable?.();
  } catch {
    return false;
  }
}

export async function sendViaXiaomiNativeInterconnect(jsonPayload: string): Promise<boolean> {
  if (!NativeBridge?.sendInterconnectPayload) return false;
  try {
    return Boolean(await NativeBridge.sendInterconnectPayload(jsonPayload));
  } catch {
    return false;
  }
}
