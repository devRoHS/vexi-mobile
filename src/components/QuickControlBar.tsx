import { StyleSheet, Text, View } from 'react-native';

import { ControlButton } from './ControlButton';
import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';
import { EMPTY_EQUIPMENT_STATUS } from '../types/device';
import {
  equipmentStateTone,
  formatMainErrorCode,
  formatRequestSignal,
  isForceModeHighlighted,
  resolveEquipmentState,
  resolveModeButtonHighlights,
  type EquipmentStateTone,
} from '../utils/equipmentStatusDisplay';

const stateValueColors: Record<EquipmentStateTone, string> = {
  normal: colors.greenDark,
  warning: colors.yellowDark,
  error: colors.redDark,
  idle: colors.textMuted,
};

const MODE_BUTTONS = [
  { command: 'autoMode' as const, label: 'Auto', key: 'auto' as const },
  { command: 'manualMode' as const, label: 'Manual', key: 'manual' as const },
  { command: 'setupMode' as const, label: 'Setup', key: 'setup' as const },
];

function StatusField({
  label,
  value,
  tone = 'idle',
}: {
  label: string;
  value: string;
  tone?: EquipmentStateTone;
}) {
  const valueColor = stateValueColors[tone];
  const isError = tone === 'error';

  return (
    <View style={styles.statusField}>
      <Text style={styles.statusLabel}>{label}</Text>
      <View style={[styles.statusValueBox, isError && styles.statusValueError]}>
        <Text style={[styles.statusValue, { color: isError ? colors.white : valueColor }]} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

export function QuickControlBar() {
  const sendControl = useDeviceStore((s) => s.sendControl);
  const status = useDeviceStore((s) =>
    s.activeDeviceId ? s.equipmentStatus[s.activeDeviceId] ?? EMPTY_EQUIPMENT_STATUS : undefined,
  );

  const equipmentStateLabel = resolveEquipmentState(status);
  const modeButtons = resolveModeButtonHighlights(status);
  const tone = equipmentStateTone(status);
  const isForceMode = isForceModeHighlighted(status);

  return (
    <View style={styles.container}>
      <View style={styles.statusRow}>
        <StatusField label="설비 상태" value={equipmentStateLabel} tone={tone} />
        <StatusField
          label="에러코드"
          value={formatMainErrorCode(status)}
          tone={status?.abnormality === 'error' ? 'error' : 'idle'}
        />
        <StatusField
          label="요구신호"
          value={formatRequestSignal(status)}
          tone={
            status?.workRequest === '요구중' || status?.jobRequest ? 'normal' : 'idle'
          }
        />
      </View>
      <View style={styles.modeRow}>
        {MODE_BUTTONS.map((item) => {
          const active = modeButtons[item.key];
          return (
            <ControlButton
              key={`${item.command}-${active ? 'on' : 'off'}`}
              label={item.label}
              tone={active ? 'blue' : 'default'}
              onPress={() => sendControl(item.command)}
              style={styles.modeButton}
            />
          );
        })}
        <ControlButton
          key={`forceMode-${isForceMode ? 'on' : 'off'}`}
          label="강제모드"
          tone={isForceMode ? 'blue' : 'default'}
          onPress={() => sendControl(isForceMode ? 'forceModeOff' : 'forceMode')}
          style={styles.modeButton}
        />
      </View>
      <View style={styles.actionRow}>
        <ControlButton
          label="Alarm Reset"
          onPress={() => sendControl('alarmReset')}
          style={styles.actionButton}
        />
        <ControlButton
          label="시작 ON"
          onPress={() => sendControl('startOn')}
          style={styles.actionButton}
        />
        <ControlButton
          label="시작 OFF"
          onPress={() => sendControl('startOff')}
          style={styles.actionButton}
        />
        <ControlButton
          label="E.Stop"
          tone="yellow"
          onPress={() => sendControl('emergencyStop')}
          style={styles.actionButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.panelDark,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 4,
  },
  statusRow: {
    flexDirection: 'row',
    gap: 4,
  },
  statusField: {
    flex: 1,
    gap: 2,
  },
  statusLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textMuted,
    textAlign: 'center',
  },
  statusValueBox: {
    minHeight: 28,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  statusValueError: {
    backgroundColor: colors.red,
  },
  statusValue: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 3,
  },
  modeButton: {
    flex: 1,
    minHeight: 30,
    minWidth: 0,
    paddingHorizontal: 2,
    paddingVertical: 3,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 4,
  },
  actionButton: {
    flex: 1,
    minHeight: 32,
    paddingVertical: 4,
  },
});
