import { useEffect, useRef, useState } from 'react';

import {
  fetchConnectedWifiProfile,
  isWifiProfileSupported,
  subscribeConnectedWifi,
  type WifiProfileResult,
} from '../services/wifiProfileService';
import { useDeviceStore } from '../stores/deviceStore';

const emptyResult: WifiProfileResult = { ssid: null, profile: undefined };

export function useConnectedWifiProfile(enabled = true) {
  const wifiSupported = isWifiProfileSupported();
  const [result, setResult] = useState<WifiProfileResult>(emptyResult);
  const lastAppliedSsid = useRef<string | null>(null);
  const applyApProfileFromSsid = useDeviceStore((state) => state.applyApProfileFromSsid);
  const setConnectedWifiSsid = useDeviceStore((state) => state.setConnectedWifiSsid);
  const activeDeviceId = useDeviceStore((state) => state.activeDeviceId);
  const connectionStatus = useDeviceStore((state) => state.connectionStatus);

  useEffect(() => {
    if (!enabled || !wifiSupported) {
      setConnectedWifiSsid(null);
      return;
    }

    let cancelled = false;

    void fetchConnectedWifiProfile().then((next) => {
      if (!cancelled) {
        setResult(next);
        setConnectedWifiSsid(next.ssid);
      }
    });

    const unsubscribe = subscribeConnectedWifi((next) => {
      if (!cancelled) {
        setResult(next);
        setConnectedWifiSsid(next.ssid);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
      setConnectedWifiSsid(null);
    };
  }, [enabled, wifiSupported, setConnectedWifiSsid]);

  useEffect(() => {
    if (!enabled || !result.ssid || !result.profile) {
      return;
    }

    const draftConnectionMode = useDeviceStore.getState().draftConnectionMode;
    if (draftConnectionMode === 'relay') {
      return;
    }

    const isUdpConnected =
      activeDeviceId != null && connectionStatus[activeDeviceId] === 'connected';
    if (isUdpConnected) {
      return;
    }

    if (lastAppliedSsid.current === result.ssid) {
      return;
    }

    lastAppliedSsid.current = result.ssid;
    applyApProfileFromSsid(result.ssid);
  }, [
    enabled,
    result.ssid,
    result.profile,
    activeDeviceId,
    connectionStatus,
    applyApProfileFromSsid,
  ]);

  return result;
}
