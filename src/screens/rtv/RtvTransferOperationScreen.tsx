import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ControlButton } from '../../components/ControlButton';
import { Panel } from '../../components/Panel';
import { EMS_MOVE_JOB_NUMBER } from '../../protocol/emsJob';
import { useDeviceStore } from '../../stores/deviceStore';
import { colors } from '../../theme/colors';

type SubTab = 'move' | 'loadUnload' | 'transfer' | 'destChange';

function NumericStepper({
  value,
  onChange,
  min = 0,
  max = 999999,
  compact = false,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  compact?: boolean;
}) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  const commitText = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      onChange(min);
      setText(String(min));
      return min;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (Number.isNaN(parsed)) {
      setText(String(value));
      return value;
    }
    const next = clamp(parsed);
    onChange(next);
    setText(String(next));
    return next;
  };

  const handleTextChange = (raw: string) => {
    setText(raw);
    const trimmed = raw.trim();
    if (trimmed === '') return;
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isNaN(parsed)) {
      onChange(clamp(parsed));
    }
  };

  return (
    <View style={[styles.stepper, compact && styles.stepperCompact]}>
      <Pressable
        style={[styles.stepBtn, compact && styles.stepBtnCompact]}
        onPress={() => onChange(clamp(value - 1))}
      >
        <Text style={[styles.stepBtnText, compact && styles.stepBtnTextCompact]}>-</Text>
      </Pressable>
      <TextInput
        style={[styles.stepperInput, compact && styles.stepperInputCompact]}
        value={text}
        onChangeText={handleTextChange}
        onBlur={() => commitText(text)}
        onSubmitEditing={() => commitText(text)}
        keyboardType="number-pad"
        returnKeyType="done"
        selectTextOnFocus
      />
      <Pressable
        style={[styles.stepBtn, compact && styles.stepBtnCompact]}
        onPress={() => onChange(clamp(value + 1))}
      >
        <Text style={[styles.stepBtnText, compact && styles.stepBtnTextCompact]}>+</Text>
      </Pressable>
    </View>
  );
}

function NumField({
  label,
  value,
  onChange,
  unit,
  min = 0,
  max = 999999,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  unit?: string;
  min?: number;
  max?: number;
}) {
  return (
    <View style={styles.paramRow}>
      <Text style={styles.paramLabel}>{label}</Text>
      <NumericStepper value={value} onChange={onChange} min={min} max={max} />
      {unit ? <Text style={styles.paramUnit}>{unit}</Text> : null}
    </View>
  );
}

export function RtvTransferOperationScreen() {
  const sendJobCommand = useDeviceStore((s) => s.sendJobCommand);

  const [subTab, setSubTab] = useState<SubTab>('move');
  const [jobNumber, setJobNumber] = useState(EMS_MOVE_JOB_NUMBER);
  const [station, setStation] = useState(1);
  const [position, setPosition] = useState(1);
  const [loadStation, setLoadStation] = useState(2);
  const [unloadStation, setUnloadStation] = useState(7);

  const sharedParams = {
    jobNumber,
  };

  const sendMove = (destination: number) => {
    sendJobCommand({
      type: 'move',
      destination: Math.max(0, Math.min(255, destination)),
      params: sharedParams,
    });
  };

  const subTabs: { key: SubTab; label: string }[] = [
    { key: 'move', label: '이동 (0x01)' },
    { key: 'loadUnload', label: '적재/이재' },
    { key: 'transfer', label: '스테이션반송 (0x15)' },
    { key: 'destChange', label: '목적지변경 (0x17)' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.paramSection}>
        <Panel title="반송 운전 파라미터">
          <NumField label="작업번호" value={jobNumber} onChange={setJobNumber} />
        </Panel>
      </View>

      <View style={styles.subTabs}>
        {subTabs.map((tab) => (
          <ControlButton
            key={tab.key}
            label={tab.label}
            tone={subTab === tab.key ? 'blue' : 'default'}
            style={styles.subTab}
            onPress={() => setSubTab(tab.key)}
          />
        ))}
      </View>

      {subTab === 'move' ? (
        <Panel title="이동">
          <View style={styles.moveBlock}>
            <View style={styles.moveFieldRow}>
              <Text style={styles.destLabel}>Station 이동</Text>
              <NumericStepper value={station} onChange={setStation} min={0} max={255} />
            </View>
            <ControlButton label="이동" tone="blue" onPress={() => sendMove(station)} />
          </View>
          <View style={[styles.moveBlock, styles.moveBlockSpaced]}>
            <View style={styles.moveFieldRow}>
              <Text style={styles.destLabel}>Position 이동</Text>
              <NumericStepper value={position} onChange={setPosition} min={0} max={255} />
            </View>
            <ControlButton label="이동" tone="blue" onPress={() => sendMove(position)} />
          </View>
        </Panel>
      ) : null}

      {subTab === 'loadUnload' ? (
        <Panel title="적재 / 이재">
          <View style={styles.moveBlock}>
            <View style={styles.moveFieldRow}>
              <Text style={styles.destLabel}>적재 Station</Text>
              <NumericStepper value={loadStation} onChange={setLoadStation} min={0} max={255} />
            </View>
            <ControlButton
              label="적재"
              tone="blue"
              onPress={() =>
                sendJobCommand({
                  type: 'loading',
                  station: loadStation,
                  loadingHeightCm: 0,
                  params: sharedParams,
                })
              }
            />
          </View>
          <View style={[styles.moveBlock, styles.moveBlockSpaced]}>
            <View style={styles.moveFieldRow}>
              <Text style={styles.destLabel}>이재 Station</Text>
              <NumericStepper value={unloadStation} onChange={setUnloadStation} min={0} max={255} />
            </View>
            <ControlButton
              label="이재"
              tone="blue"
              onPress={() =>
                sendJobCommand({
                  type: 'unloading',
                  station: unloadStation,
                  unloadingHeightCm: 0,
                  params: sharedParams,
                })
              }
            />
          </View>
        </Panel>
      ) : null}

      {subTab === 'transfer' ? (
        <Panel title="스테이션간 반송">
          <View style={styles.moveRow}>
            <Text style={styles.moveUnit}>FROM</Text>
            <NumericStepper value={loadStation} onChange={setLoadStation} min={0} max={255} />
            <Text style={styles.moveUnit}>TO</Text>
            <NumericStepper value={unloadStation} onChange={setUnloadStation} min={0} max={255} />
          </View>
          <ControlButton
            label="반송 시작"
            tone="blue"
            onPress={() =>
              sendJobCommand({
                type: 'transfer',
                loadStation,
                unloadStation,
                loadingHeightCm: 0,
                unloadingHeightCm: 0,
                params: sharedParams,
              })
            }
          />
        </Panel>
      ) : null}

      {subTab === 'destChange' ? (
        <Panel title="목적 스테이션 변경">
          <View style={styles.moveRow}>
            <Text style={styles.destLabel}>이재</Text>
            <NumericStepper value={unloadStation} onChange={setUnloadStation} min={0} max={255} />
          </View>
          <ControlButton
            label="목적지 변경 요청"
            tone="blue"
            onPress={() =>
              sendJobCommand({
                type: 'destChange',
                loadStation: 0,
                unloadStation,
                loadingHeightCm: 0,
                unloadingHeightCm: 0,
                params: sharedParams,
              })
            }
          />
        </Panel>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 8, gap: 8 },
  paramSection: { gap: 8 },
  paramRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  paramLabel: { flex: 1, fontSize: 11, fontWeight: '700' },
  paramUnit: { fontSize: 11, color: colors.textMuted },
  subTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  subTab: { minWidth: 100, flexGrow: 1 },
  moveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  moveBlock: {
    marginBottom: 8,
    gap: 4,
  },
  moveBlockSpaced: {
    marginTop: 20,
  },
  moveFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  destLabel: { minWidth: 110, fontSize: 11, fontWeight: '700' },
  moveUnit: { fontSize: 11, fontWeight: '700' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  stepperCompact: {
    gap: 2,
    paddingHorizontal: 2,
    paddingVertical: 1,
    flexShrink: 1,
  },
  stepBtn: {
    minWidth: 24,
    alignItems: 'center',
    padding: 4,
  },
  stepBtnCompact: {
    minWidth: 20,
    padding: 2,
  },
  stepBtnText: { fontSize: 14, fontWeight: '700' },
  stepBtnTextCompact: { fontSize: 12 },
  stepperInput: {
    minWidth: 56,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  stepperInputCompact: {
    minWidth: 36,
    width: 36,
    fontSize: 11,
    paddingHorizontal: 2,
  },
});
