import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import {
  formatConnectionTargetForMode,
  getEffectiveUnitCount,
  getEquipmentIp,
  getPhoneIpDescription,
  getPhoneIpHint,
  getSsidsForType,
  getUdpPort,
  MAX_UNITS,
} from '../config/network';
import { ControlButton } from '../components/ControlButton';
import { RelayConnectionSelectors } from '../components/RelayConnectionSelectors';
import { Panel } from '../components/Panel';
import { StatusBadge } from '../components/StatusBadge';
import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';
import type { ConnectionMode, DeviceType } from '../types/device';

const deviceTypes: DeviceType[] = ['EMS', 'RTV', 'SRM'];

export function ConnectionPanel() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const {
    draftType,
    draftDeviceId,
    draftIp,
    draftPort,
    draftSsid,
    draftConnectionMode,
    draftRelayLine,
    draftRelayArea,
    draftRelaySiteId,
    draftRelayLineSlot,
    activeDeviceId,
    connectionStatus,
    equipmentStatus,
    commFailure,
    setDraftType,
    setDraftDeviceId,
    setDraftSsid,
    setDraftConnectionMode,
    setDraftRelayLine,
    setDraftRelayArea,
    setDraftRelayLineSlot,
    connectDraft,
    disconnectActive,
    sendControl,
  } = useDeviceStore();

  const activeStatus = activeDeviceId ? equipmentStatus[activeDeviceId] : undefined;
  const status = activeDeviceId ? connectionStatus[activeDeviceId] : 'disconnected';
  const isConnected = status === 'connected';
  const isDeviceMode = draftConnectionMode === 'device';
  const isRelayMode = draftConnectionMode === 'relay';
  const unitOptions = Array.from(
    {
      length: isDeviceMode
        ? MAX_UNITS[draftType]
        : getEffectiveUnitCount(draftType, 'relay', draftRelaySiteId, null, draftRelayLineSlot),
    },
    (_, index) => index + 1,
  );
  const ssidOptions = getSsidsForType(draftType);
  const isSrm = draftType === 'SRM';

  return (
    <View style={[styles.container, isWide ? styles.containerWide : styles.containerNarrow]}>
      <Panel title="연결 장치 정보">
        <View style={styles.row}>
          <Text style={styles.label}>장치 타입</Text>
          <StatusBadge label={draftType} tone="yellow" compact />
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>장치 ID</Text>
          <Text style={styles.value}>{draftDeviceId}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>장치 FW</Text>
          <Text style={styles.value}>{activeStatus?.version ?? 'EMS V2.06'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>설비 ID</Text>
          <Text style={styles.value}>{activeStatus?.equipmentId ?? '-'}</Text>
        </View>
        <View style={styles.statusRow}>
          <StatusBadge
            label={commFailure || !isConnected ? '통신 불능' : '통신 정상'}
            tone={commFailure || !isConnected ? 'red' : 'green'}
          />
          <StatusBadge
            label={activeStatus?.abnormality === 'normal' ? '정상 상태' : '이상 상태'}
            tone={activeStatus?.abnormality === 'normal' ? 'green' : 'red'}
          />
        </View>
      </Panel>

      <Panel title="통신설정">
        <Text style={styles.commLabel}>
          UDP (Port {getUdpPort(draftType)})
        </Text>
        <Text style={styles.commSub}>
          EMS/RTV: 9000 · SRM: 11000 · 설비 응답은 UDP 콜백으로 수신
        </Text>

        <View style={styles.networkRow}>
          {(
            [
              { key: 'relay', label: '서버 경유' },
              { key: 'device', label: '실설비(AP)' },
              { key: 'simulator', label: '시뮬레이터' },
            ] as { key: ConnectionMode; label: string }[]
          ).map((item) => (
            <Pressable key={item.key} onPress={() => setDraftConnectionMode(item.key)}>
              <StatusBadge
                label={item.label}
                tone={draftConnectionMode === item.key ? 'yellow' : 'gray'}
                compact
              />
            </Pressable>
          ))}
        </View>

        <View style={styles.selectorRow}>
          {deviceTypes.map((type) => (
            <Pressable key={type} onPress={() => setDraftType(type)}>
              <StatusBadge label={type} tone={draftType === type ? 'yellow' : 'gray'} compact />
            </Pressable>
          ))}
        </View>

        {isRelayMode ? (
          <>
            <RelayConnectionSelectors
              draftRelayLine={draftRelayLine}
              draftRelayArea={draftRelayArea}
              draftRelaySiteId={draftRelaySiteId}
              draftRelayLineSlot={draftRelayLineSlot}
              draftDeviceId={draftDeviceId}
              draftType={draftType}
              onFactoryLineChange={setDraftRelayLine}
              onAreaChange={setDraftRelayArea}
              onLineSlotChange={setDraftRelayLineSlot}
              onUnitChange={setDraftDeviceId}
            />
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                서버:{' '}
                {formatConnectionTargetForMode(
                  'relay',
                  draftType,
                  draftDeviceId,
                  draftRelaySiteId,
                  draftRelayLineSlot,
                )}
              </Text>
              <Text style={styles.infoHint}>
                NAT: 외부포트 {draftPort} → 설비 UDP 9000 · dstIndex {draftDeviceId}
              </Text>
            </View>
          </>
        ) : isDeviceMode ? (
          <>
            {!isSrm ? (
              <>
                <Text style={styles.fieldLabel}>호기</Text>
                <Text style={styles.commSub}>AP SSID로 라인·대수가 결정됩니다.</Text>
                <View style={styles.selectorRow}>
                  {unitOptions.map((id) => (
                    <Pressable key={id} onPress={() => setDraftDeviceId(id)}>
                      <StatusBadge
                        label={String(id)}
                        tone={draftDeviceId === id ? 'blue' : 'gray'}
                        compact
                      />
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            <Text style={styles.fieldLabel}>Wi-Fi SSID ({draftType})</Text>
            <Text style={styles.commSub}>
              {draftType === 'EMS'
                ? 'SR50H / SR150H 계열 AP에 연결 후 통신합니다.'
                : draftType === 'RTV'
                  ? 'RTV-SY / RTV-LI 계열 AP에 연결 후 통신합니다.'
                  : 'SRM 전용 AP에 연결 후 통신합니다.'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.ssidScroll}>
              <View style={styles.selectorRow}>
                {ssidOptions.map((ssid) => (
                  <Pressable key={ssid} onPress={() => setDraftSsid(ssid)}>
                    <StatusBadge
                      label={ssid}
                      tone={draftSsid === ssid ? 'blue' : 'gray'}
                      compact
                    />
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <View style={styles.infoBox}>
              <Text style={styles.infoText}>설비 IP: {getEquipmentIp(draftType, draftDeviceId)}</Text>
              <Text style={styles.infoText}>핸드폰 IP 권장: {getPhoneIpHint()}</Text>
              <Text style={styles.infoHint}>{getPhoneIpDescription()}</Text>
            </View>
          </>
        ) : (
          <View style={styles.infoBox}>
            <Text style={styles.infoText}>내장 시뮬레이터 (PC/서버 불필요)</Text>
            <Text style={styles.infoHint}>
              통신 연결만 누르면 샘플 설비 데이터로 UI를 확인할 수 있습니다.
            </Text>
          </View>
        )}

        <Text style={styles.fieldLabel}>대상 IP:Port</Text>
        <Text style={styles.readOnlyIp}>
          {formatConnectionTargetForMode(
            draftConnectionMode,
            draftType,
            draftDeviceId,
            draftRelaySiteId,
            draftRelayLineSlot,
          )}
        </Text>

        <View style={styles.buttonRow}>
          <ControlButton label="통신 연결" tone="blue" onPress={() => void connectDraft()} />
          <ControlButton label="끊기" tone="red" onPress={disconnectActive} />
        </View>
      </Panel>

      <View style={styles.bottomControls}>
        <ControlButton label="Alarm Reset" onPress={() => sendControl('alarmReset')} />
        <ControlButton label="Auto 모드 설정" onPress={() => sendControl('autoMode')} />
        <ControlButton label="Manual 모드 설정" onPress={() => sendControl('manualMode')} />
        <ControlButton label="비상정지 (E.Stop)" tone="yellow" onPress={() => sendControl('emergencyStop')} />
        <ControlButton label="정지 (Stop)" tone="red" onPress={() => sendControl('cycleStop')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    padding: 6,
  },
  containerWide: {
    width: 220,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  containerNarrow: {
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  label: {
    fontSize: 12,
    color: colors.text,
  },
  value: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  commLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  commSub: {
    fontSize: 11,
    marginBottom: 8,
    color: colors.textMuted,
  },
  fieldLabel: {
    fontSize: 11,
    marginBottom: 4,
    color: colors.textMuted,
  },
  readOnlyIp: {
    backgroundColor: colors.inputBg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  networkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 8,
  },
  selectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 8,
  },
  ssidScroll: {
    marginBottom: 4,
  },
  infoBox: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    marginBottom: 8,
    gap: 2,
  },
  infoText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },
  infoHint: {
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 2,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 6,
  },
  bottomControls: {
    gap: 6,
    marginTop: 4,
  },
});
