import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ControlButton } from './ControlButton';
import { Panel } from './Panel';
import { SettingsFieldEditor } from './SettingsFieldEditor';
import { EMS_LIFT_SETTINGS_RESPONSE } from '../protocol/emsDeviceSettings';
import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';
import { EMPTY_DEVICE_SETTINGS } from '../types/deviceSettings';
import type { AxisSettingsFieldKey } from '../types/deviceSettingsFields';
import { useActiveEquipmentStatus } from '../utils/useActiveEquipmentStatus';
import { isSetupModeHighlighted } from '../utils/equipmentStatusDisplay';

export function EmsLiftDriveSettingsEditor() {
  const status = useActiveEquipmentStatus();
  const activeDeviceId = useDeviceStore((s) => s.activeDeviceId);
  const storedSettings = useDeviceStore((s) =>
    s.activeDeviceId ? s.deviceSettings[s.activeDeviceId] : undefined,
  );
  const readDeviceSettings = useDeviceStore((s) => s.readDeviceSettings);
  const writeDeviceSettings = useDeviceStore((s) => s.writeDeviceSettings);
  const patchAxisSetting = useDeviceStore((s) => s.patchAxisSetting);
  const liftBlockLoaded = useDeviceStore((s) =>
    Boolean(
      s.activeDeviceId &&
        s.liftSettingsRawBlock[s.activeDeviceId]?.length === EMS_LIFT_SETTINGS_RESPONSE.DATA_SIZE,
    ),
  );
  const writeMessage = useDeviceStore((s) =>
    s.activeDeviceId ? s.deviceSettingsWriteMessage[s.activeDeviceId] : null,
  );
  const connected = useDeviceStore((s) =>
    Boolean(s.activeDeviceId && s.connectionStatus[s.activeDeviceId] === 'connected'),
  );

  const editable = connected && Boolean(activeDeviceId);
  const setupMode = isSetupModeHighlighted(status);
  const canWrite = editable && liftBlockLoaded && setupMode;
  const deviceSettings = storedSettings ?? EMPTY_DEVICE_SETTINGS;

  const handleChange = (field: AxisSettingsFieldKey, value: string) => {
    if (!activeDeviceId) {
      return;
    }
    patchAxisSetting('lift', field, value);
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.actionRow}>
        <ControlButton
          label="데이터 읽기"
          tone="blue"
          disabled={!editable}
          onPress={readDeviceSettings}
          style={styles.actionButton}
        />
        <ControlButton
          label="데이터 쓰기"
          tone="yellow"
          disabled={!canWrite}
          onPress={writeDeviceSettings}
          style={styles.actionButton}
        />
      </View>

      {!editable ? (
        <Text style={styles.hint}>
          장치에서 값을 읽거나 쓰려면 연결 후 「데이터 읽기/쓰기」를 사용하세요. 데이터는 "SETUP모드"에서만 변경가능합니다.
        </Text>
      ) : !liftBlockLoaded ? (
        <Text style={styles.hint}>
          쓰기 전에 「데이터 읽기」로 승강드라이브 설정(320바이트)을 먼저 불러와야 합니다. 읽은 값을 수정한 뒤 쓰기를 실행하세요. 쓰기는 셋업모드에서만 가능합니다.
        </Text>
      ) : !setupMode ? (
        <Text style={styles.hint}>
          「데이터 쓰기」는 설비가 셋업모드(상태조회 인덱스 63 Bit3 ON)일 때만 사용할 수 있습니다. 하단 Setup 버튼으로 셋업모드 진입 후 쓰기하세요.
        </Text>
      ) : (
        <Text style={styles.hint}>데이터 읽기는 언제든 가능합니다. 쓰기는 셋업모드에서만 가능합니다.</Text>
      )}

      {writeMessage ? (
        <Text style={[styles.hint, styles.writeFeedback]}>{writeMessage}</Text>
      ) : null}

      <Panel title="승강 데이터">
        <SettingsFieldEditor
          axis="lift"
          settings={deviceSettings.lift}
          disabled={!editable}
          onChange={handleChange}
        />
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  content: {
    padding: 8,
    gap: 8,
    flexGrow: 1,
    alignSelf: 'stretch',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    minHeight: 40,
  },
  hint: {
    fontSize: 11,
    color: colors.textMuted,
    paddingHorizontal: 4,
  },
  writeFeedback: {
    color: colors.text,
    fontWeight: '700',
  },
});
