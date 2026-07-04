import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ControlButton } from './ControlButton';
import { Panel } from './Panel';
import { EmsPositionTableEditor } from './EmsPositionTableEditor';
import { EMS_POSITION_RESPONSE } from '../protocol/emsPositionSettings';
import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';
import { EMPTY_EMS_POSITION_SETTINGS } from '../types/emsPositionSettings';
import { useActiveEquipmentStatus } from '../utils/useActiveEquipmentStatus';
import { isSetupModeHighlighted } from '../utils/equipmentStatusDisplay';

export function EmsPositionSettingsEditor() {
  const status = useActiveEquipmentStatus();
  const activeDeviceId = useDeviceStore((s) => s.activeDeviceId);
  const storedPositions = useDeviceStore((s) =>
    s.activeDeviceId ? s.emsPositionSettings[s.activeDeviceId] : undefined,
  );
  const readEmsPositionSettings = useDeviceStore((s) => s.readEmsPositionSettings);
  const writeEmsPositionSettings = useDeviceStore((s) => s.writeEmsPositionSettings);
  const patchEmsPositionSetting = useDeviceStore((s) => s.patchEmsPositionSetting);
  const blockLoaded = useDeviceStore((s) =>
    Boolean(
      s.activeDeviceId &&
        s.emsPositionRawBlock[s.activeDeviceId]?.length === EMS_POSITION_RESPONSE.DATA_SIZE,
    ),
  );
  const readMessage = useDeviceStore((s) =>
    s.activeDeviceId ? s.emsPositionReadMessage[s.activeDeviceId] : null,
  );
  const writeMessage = useDeviceStore((s) =>
    s.activeDeviceId ? s.emsPositionWriteMessage[s.activeDeviceId] : null,
  );
  const feedbackMessage = writeMessage ?? readMessage;
  const connected = useDeviceStore((s) =>
    Boolean(s.activeDeviceId && s.connectionStatus[s.activeDeviceId] === 'connected'),
  );

  const editable = connected && Boolean(activeDeviceId);
  const setupMode = isSetupModeHighlighted(status);
  const canWrite = editable && blockLoaded && setupMode;
  const positions = storedPositions ?? EMPTY_EMS_POSITION_SETTINGS;

  const handleChange = (id: number, value: string) => {
    if (!activeDeviceId) {
      return;
    }
    patchEmsPositionSetting(id, value);
  };

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.actionRow}>
        <ControlButton
          label="데이터 읽기"
          tone="blue"
          disabled={!editable}
          onPress={readEmsPositionSettings}
          style={styles.actionButton}
        />
        <ControlButton
          label="데이터 쓰기"
          tone="yellow"
          disabled={!canWrite}
          onPress={writeEmsPositionSettings}
          style={styles.actionButton}
        />
      </View>

      {!editable ? (
        <Text style={styles.hint}>
          장치에서 값을 읽거나 쓰려면 연결 후 「데이터 읽기/쓰기」를 사용하세요. 데이터는 "SETUP모드"에서만 변경가능합니다.
        </Text>
      ) : !blockLoaded ? (
        <Text style={styles.hint}>
          쓰기 전에 「데이터 읽기」로 위치설정(475바이트)을 먼저 불러와야 합니다. 읽은 값을 수정한 뒤 쓰기를 실행하세요. 쓰기는 셋업모드에서만 가능합니다.
        </Text>
      ) : !setupMode ? (
        <Text style={styles.hint}>
          「데이터 쓰기」는 설비가 셋업모드(상태조회 인덱스 63 Bit3 ON)일 때만 사용할 수 있습니다. 하단 Setup 버튼으로 셋업모드 진입 후 쓰기하세요.
        </Text>
      ) : (
        <Text style={styles.hint}>데이터 읽기는 언제든 가능합니다. 쓰기는 셋업모드에서만 가능합니다.</Text>
      )}

      {feedbackMessage ? (
        <Text style={[styles.hint, styles.writeFeedback]}>{feedbackMessage}</Text>
      ) : null}

      <View style={styles.currentPositionRow}>
        <View style={styles.currentPositionCell}>
          <Text style={styles.currentPositionLabelText}>현재위치 (mm)</Text>
        </View>
        <View style={[styles.currentPositionCell, styles.currentPositionValueCell]}>
          <Text style={styles.currentPositionValueText}>{String(status.travelPositionMm)}</Text>
        </View>
      </View>

      <Panel title="Position">
        <EmsPositionTableEditor positions={positions} disabled={!editable} onChange={handleChange} />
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
  currentPositionRow: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    minHeight: 32,
  },
  currentPositionCell: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.blue,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  currentPositionValueCell: {
    borderRightWidth: 0,
    backgroundColor: colors.white,
  },
  currentPositionLabelText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  currentPositionValueText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
});
