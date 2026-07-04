import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MAX_UNITS, getUdpPort } from '../config/network';
import { ControlButton } from '../components/ControlButton';
import { Panel } from '../components/Panel';
import { StatusBadge } from '../components/StatusBadge';
import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';
import type { DeviceType } from '../types/device';

const deviceTypes: DeviceType[] = ['EMS', 'RTV', 'SRM'];

export function ConnectionSettingsPanel() {
  const {
    draftType,
    draftDeviceId,
    draftIp,
    activeDeviceId,
    connectionStatus,
    equipmentStatus,
    commFailure,
    setDraftType,
    setDraftDeviceId,
    connectDraft,
    disconnectActive,
  } = useDeviceStore();

  const activeStatus = activeDeviceId ? equipmentStatus[activeDeviceId] : undefined;
  const status = activeDeviceId ? connectionStatus[activeDeviceId] : 'disconnected';
  const isCommOk = status === 'connected' && !commFailure;
  const unitOptions = Array.from({ length: MAX_UNITS[draftType] }, (_, index) => index + 1);
  const isSrm = draftType === 'SRM';

  return (
    <ScrollView contentContainerStyle={styles.container}>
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
          <Text style={styles.value}>{activeStatus?.version ?? '-'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>설비 ID</Text>
          <Text style={styles.value}>{activeStatus?.equipmentId ?? '-'}</Text>
        </View>
        <View style={styles.statusRow}>
          <StatusBadge
            label={
              status === 'connecting'
                ? '응답 대기'
                : isCommOk
                  ? '통신 정상'
                  : '통신 불능'
            }
            tone={isCommOk ? 'green' : status === 'connecting' ? 'yellow' : 'red'}
          />
          <StatusBadge
            label={activeStatus?.abnormality === 'normal' ? '정상 상태' : '이상 상태'}
            tone={activeStatus?.abnormality === 'normal' ? 'green' : 'red'}
          />
        </View>
      </Panel>

      <Panel title="통신설정">
        <Text style={styles.fieldLabel}>설비 종류</Text>
        <View style={styles.selectorRow}>
          {deviceTypes.map((type) => (
            <Pressable key={type} onPress={() => setDraftType(type)}>
              <StatusBadge label={type} tone={draftType === type ? 'yellow' : 'gray'} compact />
            </Pressable>
          ))}
        </View>

        {isSrm ? (
          <Text style={styles.hint}>SRM — 1대 고정</Text>
        ) : (
          <>
            <Text style={styles.fieldLabel}>호기</Text>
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
        )}

        <Text style={styles.fieldLabel}>대상 IP</Text>
        <Text style={styles.readOnlyIp}>{draftIp}</Text>

        <Text style={styles.fieldLabel}>UDP 포트</Text>
        <Text style={styles.readOnlyIp}>{getUdpPort(draftType)}</Text>

        <View style={styles.buttonRow}>
          <ControlButton label="통신 연결" tone="blue" onPress={() => void connectDraft()} />
          <ControlButton label="끊기" tone="red" onPress={disconnectActive} />
        </View>
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 8, gap: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  statusRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  label: { fontSize: 12, color: colors.text },
  value: { fontSize: 12, fontWeight: '700', color: colors.text },
  fieldLabel: { fontSize: 11, marginBottom: 4, color: colors.textMuted },
  hint: { fontSize: 11, color: colors.textMuted, marginBottom: 8 },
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
  selectorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginBottom: 8 },
  buttonRow: { flexDirection: 'row', gap: 6 },
});
