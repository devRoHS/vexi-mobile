import { NativeModules, Platform } from 'react-native';

import { lookupApProfile } from '../config/network';

export type WifiProfileResult = {
  ssid: string | null;
  profile: ReturnType<typeof lookupApProfile>;
};

const emptyResult: WifiProfileResult = { ssid: null, profile: undefined };

function normalizeSsid(raw: string | null | undefined): string | null {
  const ssid = raw?.trim();
  if (!ssid || ssid === '<unknown ssid>' || ssid === 'SSID Not Available') {
    return null;
  }
  return ssid;
}

/** Dev client rebuild 전에는 false — NetInfo 호출 시 앱이 멈출 수 있음 */
export function isWifiProfileSupported(): boolean {
  if (Platform.OS === 'web') {
    return false;
  }
  return NativeModules.RNCNetInfo != null;
}

function loadNetInfoModule() {
  if (!isWifiProfileSupported()) {
    return null;
  }

  try {
    return require('@react-native-community/netinfo').default as typeof import('@react-native-community/netinfo').default;
  } catch {
    return null;
  }
}

function loadLocationModule() {
  try {
    return require('expo-location') as typeof import('expo-location');
  } catch {
    return null;
  }
}

async function ensureLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }

  const Location = loadLocationModule();
  if (!Location) {
    return false;
  }

  try {
    const current = await Location.getForegroundPermissionsAsync();
    if (current.granted) {
      return true;
    }
    const requested = await Location.requestForegroundPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function fetchConnectedWifiProfile(): Promise<WifiProfileResult> {
  if (!isWifiProfileSupported()) {
    return emptyResult;
  }

  const NetInfo = loadNetInfoModule();
  if (!NetInfo) {
    return emptyResult;
  }

  try {
    await ensureLocationPermission();
    const state = await NetInfo.fetch();
    const rawSsid =
      state.type === 'wifi' && state.details && 'ssid' in state.details
        ? (state.details.ssid as string | null | undefined)
        : null;
    const ssid = normalizeSsid(rawSsid);
    return { ssid, profile: ssid ? lookupApProfile(ssid) : undefined };
  } catch {
    return emptyResult;
  }
}

export function subscribeConnectedWifi(onChange: (result: WifiProfileResult) => void): () => void {
  if (!isWifiProfileSupported()) {
    return () => {};
  }

  const NetInfo = loadNetInfoModule();
  if (!NetInfo) {
    return () => {};
  }

  try {
    return NetInfo.addEventListener(() => {
      void fetchConnectedWifiProfile().then(onChange);
    });
  } catch {
    return () => {};
  }
}
