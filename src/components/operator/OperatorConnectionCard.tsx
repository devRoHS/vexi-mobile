import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  formatConnectionTargetForMode,
  getConfiguredRelaySites,
  getEffectiveUnitCount,
  getRelayUnitLabel,
} from '../../config/network';
import { useConnectedWifiProfile } from '../../hooks/useConnectedWifiProfile';
import { useDeviceStore } from '../../stores/deviceStore';
import type { DeviceType } from '../../types/device';

const deviceTypes: DeviceType[] = ['EMS', 'RTV', 'SRM'];

function connectionLabel(
  status: 'disconnected' | 'connecting' | 'connected' | 'error' | undefined,
  commFailure: boolean,
): { text: string; tone: 'ok' | 'wait' | 'fail' } {
  if (status === 'connecting') {
    return { text: '연결 중', tone: 'wait' };
  }
  if (status === 'connected' && !commFailure) {
    return { text: '통신 정상', tone: 'ok' };
  }
  return { text: '미연결', tone: 'fail' };
}

export function OperatorConnectionCard() {
  const {
    draftType,
    draftDeviceId,
    draftIp,
    draftPort,
    draftConnectionMode,
    draftRelaySiteId,
    activeDeviceId,
    connectionStatus,
    commFailure,
    setDraftType,
    setDraftDeviceId,
    setDraftConnectionMode,
    setDraftRelaySite,
    connectDraft,
    disconnectActive,
  } = useDeviceStore();

  const status = activeDeviceId ? connectionStatus[activeDeviceId] : 'disconnected';
  const isCommOk = status === 'connected' && !commFailure;
  const conn = connectionLabel(status, commFailure);
  const [expanded, setExpanded] = useState(!isCommOk);
  const wifi = useConnectedWifiProfile(expanded);
  const connectedWifiSsid = useDeviceStore((state) => state.connectedWifiSsid);
  const unitLimit = getEffectiveUnitCount(
    draftType,
    draftConnectionMode,
    draftRelaySiteId,
    connectedWifiSsid,
  );
  const unitOptions = Array.from({ length: unitLimit }, (_, index) => index + 1);
  const isSrm = draftType === 'SRM';
  const isRelayMode = draftConnectionMode === 'relay';
  const relaySites = getConfiguredRelaySites();
  const relayUnitLabel = isRelayMode ? getRelayUnitLabel(draftRelaySiteId, draftDeviceId) : undefined;
  const wifiProfileNote =
    wifi.profile && wifi.profile.type === draftType
      ? `Wi-Fi ${wifi.ssid} — ${wifi.profile.unitCount}대`
      : wifi.ssid
        ? `Wi-Fi ${wifi.ssid}`
        : null;

  useEffect(() => {
    setExpanded(!isCommOk);
  }, [isCommOk]);

  const summary = formatConnectionTargetForMode(
    draftConnectionMode,
    draftType,
    draftDeviceId,
    draftRelaySiteId,
  );

  return (
    <View style={styles.card}>
      <Pressable style={styles.header} onPress={() => setExpanded((v) => !v)}>
        <View style={styles.headerMain}>
          <Text style={styles.headerTitle}>설비 연결</Text>
          <View
            style={[
              styles.statusPill,
              conn.tone === 'ok' && styles.statusOk,
              conn.tone === 'wait' && styles.statusWait,
              conn.tone === 'fail' && styles.statusFail,
            ]}
          >
            <Text style={styles.statusPillText}>{conn.text}</Text>
          </View>
        </View>
        <Text style={styles.summary} numberOfLines={1}>
          {summary}
        </Text>
        {wifiProfileNote ? (
          <Text style={styles.wifiNote} numberOfLines={1}>
            {wifiProfileNote}
          </Text>
        ) : null}
        <Text style={styles.chevron}>{expanded ? '▲ 접기' : '▼ 설정'}</Text>
      </Pressable>

      {expanded ? (
        <View style={styles.body}>
          <Text style={styles.fieldLabel}>설비 종류</Text>
          <View style={styles.chipRow}>
            {deviceTypes.map((type) => {
              const selected = draftType === type;
              return (
                <Pressable
                  key={type}
                  onPress={() => setDraftType(type)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{type}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.fieldLabel}>연결 방식</Text>
          <View style={styles.chipRow}>
            {(
              [
                { key: 'relay', label: '서버' },
                { key: 'device', label: 'AP' },
              ] as const
            ).map((item) => {
              const selected = draftConnectionMode === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setDraftConnectionMode(item.key)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {isRelayMode ? (
            <>
              <Text style={styles.fieldLabel}>현장 서버</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.unitScroll}
              >
                {relaySites.map((site) => {
                  const selected = draftRelaySiteId === site.id;
                  return (
                    <Pressable
                      key={site.id}
                      onPress={() => setDraftRelaySite(site.id)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                        {site.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          {isSrm ? (
            <Text style={styles.fixedUnitNote}>SRM — 1대 고정 (192.168.10.11)</Text>
          ) : (
            <>
              <Text style={styles.fieldLabel}>호기{relayUnitLabel ? ` (${relayUnitLabel})` : ''}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.unitScroll}>
                {unitOptions.map((id) => {
                  const selected = draftDeviceId === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setDraftDeviceId(id)}
                      style={[styles.unitChip, selected && styles.unitChipSelected]}
                    >
                      <Text style={[styles.unitChipText, selected && styles.unitChipTextSelected]}>{id}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          )}

          <Text style={styles.fieldLabel}>대상</Text>
          <Text style={styles.ipValue}>{summary}</Text>
          {isRelayMode ? (
            <Text style={styles.wifiNote}>NAT 포트 {draftPort} → 설비 UDP 9000</Text>
          ) : null}

          <View style={styles.buttonRow}>
            <Pressable
              style={({ pressed }) => [styles.connectBtn, pressed && styles.btnPressed]}
              onPress={() => void connectDraft()}
            >
              <Text style={styles.connectBtnText}>통신 연결</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.disconnectBtn, pressed && styles.btnPressed]}
              onPress={disconnectActive}
            >
              <Text style={styles.disconnectBtnText}>끊기</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginTop: 10,
    backgroundColor: '#1d1d1d',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  headerMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  summary: {
    color: '#aaa',
    fontSize: 12,
  },
  wifiNote: {
    color: '#33C1B1',
    fontSize: 11,
  },
  chevron: {
    color: '#33C1B1',
    fontSize: 11,
    fontWeight: '700',
    alignSelf: 'flex-end',
  },
  statusPill: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusOk: {
    backgroundColor: '#1b3a2a',
  },
  statusWait: {
    backgroundColor: '#4a3600',
  },
  statusFail: {
    backgroundColor: '#4a1a1a',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
  },
  body: {
    borderTopWidth: 1,
    borderTopColor: '#333',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  fieldLabel: {
    color: '#888',
    fontSize: 11,
    marginTop: 4,
    marginBottom: 4,
  },
  fixedUnitNote: {
    color: '#aaa',
    fontSize: 12,
    marginBottom: 8,
    marginTop: 2,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  chip: {
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#2a2a2a',
  },
  chipSelected: {
    borderColor: '#33C1B1',
    backgroundColor: '#1a3a36',
  },
  chipText: {
    color: '#bbb',
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextSelected: {
    color: '#33C1B1',
  },
  unitScroll: {
    gap: 6,
    paddingBottom: 4,
  },
  unitChip: {
    minWidth: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#444',
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitChipSelected: {
    borderColor: '#33C1B1',
    backgroundColor: '#1a3a36',
  },
  unitChipText: {
    color: '#bbb',
    fontSize: 12,
    fontWeight: '700',
  },
  unitChipTextSelected: {
    color: '#33C1B1',
  },
  ipValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    backgroundColor: '#2a2a2a',
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  connectBtn: {
    flex: 1,
    backgroundColor: '#33C1B1',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  disconnectBtn: {
    flex: 1,
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#c44',
  },
  btnPressed: {
    opacity: 0.85,
  },
  connectBtnText: {
    color: '#111',
    fontSize: 13,
    fontWeight: '700',
  },
  disconnectBtnText: {
    color: '#f88',
    fontSize: 13,
    fontWeight: '700',
  },
});
