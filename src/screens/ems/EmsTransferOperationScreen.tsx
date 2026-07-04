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
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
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
    <View style={styles.stepper}>
      <Pressable style={styles.stepBtn} onPress={() => onChange(clamp(value - 1))}>
        <Text style={styles.stepBtnText}>-</Text>
      </Pressable>
      <TextInput
        style={styles.stepperInput}
        value={text}
        onChangeText={handleTextChange}
        onBlur={() => commitText(text)}
        onSubmitEditing={() => commitText(text)}
        keyboardType="number-pad"
        returnKeyType="done"
        selectTextOnFocus
      />
      <Pressable style={styles.stepBtn} onPress={() => onChange(clamp(value + 1))}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

function OptionCheck({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable onPress={onToggle} style={styles.optionRow}>
      <Text style={styles.optionItem}>{checked ? '☑' : '□'} {label}</Text>
    </Pressable>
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

export function EmsTransferOperationScreen() {
  const sendJobCommand = useDeviceStore((s) => s.sendJobCommand);

  const [subTab, setSubTab] = useState<SubTab>('move');
  const [jobNumber, setJobNumber] = useState(EMS_MOVE_JOB_NUMBER);
  const [station, setStation] = useState(1);
  const [position, setPosition] = useState(1);
  const [loadStation, setLoadStation] = useState(2);
  const [unloadStation, setUnloadStation] = useState(7);
  const [chuckingWidth, setChuckingWidth] = useState(0);
  const [loadingHeight, setLoadingHeight] = useState(0);
  const [unloadingHeight, setUnloadingHeight] = useState(0);
  const [ignorePlc, setIgnorePlc] = useState(false);
  const [allowEmpty, setAllowEmpty] = useState(false);
  const [returnHome, setReturnHome] = useState(false);

  const transferOptions = {
    ignorePlcInterface: ignorePlc,
    allowEmptyInOut: allowEmpty,
    returnHomeStation: returnHome ? 1 : 0,
  };

  const sharedParams = {
    jobNumber,
    chuckingWidthCode: chuckingWidth,
    loadingHeightCm: loadingHeight,
    unloadingHeightCm: unloadingHeight,
    ...transferOptions,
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
    { key: 'loadUnload', label: 'Loading/Unloading' },
    { key: 'transfer', label: '스테이션반송 (0x15)' },
    { key: 'destChange', label: '목적지변경 (0x17)' },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.paramSection}>
        <Panel title="반송 운전 파라미터">
          <NumField
            label="작업번호"
            value={jobNumber}
            onChange={setJobNumber}
          />
          <NumField label="Chucking Width" value={chuckingWidth} onChange={setChuckingWidth} />
          <NumField
            label="Loading Height"
            value={loadingHeight}
            onChange={setLoadingHeight}
            unit="cm"
          />
          <NumField
            label="Unloading Height"
            value={unloadingHeight}
            onChange={setUnloadingHeight}
            unit="cm"
          />
        </Panel>
        <Panel title="반송 운전 옵션">
          <OptionCheck
            label="인터록 인터페이스 OFF (PLC 무시)"
            checked={ignorePlc}
            onToggle={() => setIgnorePlc((v) => !v)}
          />
          <OptionCheck
            label="공입고/공출고 허용"
            checked={allowEmpty}
            onToggle={() => setAllowEmpty((v) => !v)}
          />
          <OptionCheck
            label="완료 후 홈 이동"
            checked={returnHome}
            onToggle={() => setReturnHome((v) => !v)}
          />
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
        <Panel title="이 동">
          <View style={styles.moveRow}>
            <ControlButton label="Station 이동" tone="blue" style={styles.moveLabel} />
            <NumericStepper value={station} onChange={setStation} min={0} max={255} />
            <Text style={styles.moveUnit}>Station</Text>
            <ControlButton label="이동" style={styles.moveAction} onPress={() => sendMove(station)} />
          </View>
          <View style={styles.moveRow}>
            <ControlButton label="Position 이동" tone="blue" style={styles.moveLabel} />
            <NumericStepper value={position} onChange={setPosition} min={0} max={255} />
            <Text style={styles.moveUnit}>Position</Text>
            <ControlButton
              label="이동"
              style={styles.moveAction}
              onPress={() => sendMove(position)}
            />
          </View>
        </Panel>
      ) : null}

      {subTab === 'loadUnload' ? (
        <Panel title="Loading / Unloading">
          <View style={styles.moveRow}>
            <Text style={styles.moveUnit}>Loading Station</Text>
            <NumericStepper value={loadStation} onChange={setLoadStation} min={0} max={255} />
            <ControlButton
              label="Loading"
              style={styles.moveAction}
              onPress={() =>
                sendJobCommand({
                  type: 'loading',
                  station: loadStation,
                  loadingHeightCm: loadingHeight,
                  chuckingWidthCode: chuckingWidth,
                  params: sharedParams,
                })
              }
            />
          </View>
          <View style={styles.moveRow}>
            <Text style={styles.moveUnit}>Unloading Station</Text>
            <NumericStepper value={unloadStation} onChange={setUnloadStation} min={0} max={255} />
            <ControlButton
              label="Unloading"
              style={styles.moveAction}
              onPress={() =>
                sendJobCommand({
                  type: 'unloading',
                  station: unloadStation,
                  unloadingHeightCm: unloadingHeight,
                  params: sharedParams,
                })
              }
            />
          </View>
        </Panel>
      ) : null}

      {subTab === 'transfer' ? (
        <Panel title="스테이션간 화물반송">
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
                loadingHeightCm: loadingHeight,
                unloadingHeightCm: unloadingHeight,
                chuckingWidthCode: chuckingWidth,
                params: sharedParams,
              })
            }
          />
        </Panel>
      ) : null}

      {subTab === 'destChange' ? (
        <Panel title="목적 스테이션 변경">
          <View style={styles.moveRow}>
            <Text style={styles.destLabel}>Loading</Text>
            <NumericStepper value={loadStation} onChange={setLoadStation} min={0} max={255} />
          </View>
          <View style={styles.moveRow}>
            <Text style={styles.destLabel}>Unloading</Text>
            <NumericStepper value={unloadStation} onChange={setUnloadStation} min={0} max={255} />
          </View>
          <ControlButton
            label="목적지 변경 요청"
            tone="blue"
            onPress={() =>
              sendJobCommand({
                type: 'destChange',
                loadStation,
                unloadStation,
                loadingHeightCm: loadingHeight,
                unloadingHeightCm: unloadingHeight,
                chuckingWidthCode: chuckingWidth,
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
  optionRow: { marginBottom: 4 },
  optionItem: { fontSize: 11, color: colors.text },
  subTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  subTab: { minWidth: 100, flexGrow: 1 },
  moveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  moveLabel: { minWidth: 110 },
  destLabel: { minWidth: 110, fontSize: 11, fontWeight: '700' },
  moveUnit: { fontSize: 11, fontWeight: '700' },
  moveAction: { minWidth: 64 },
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
  stepBtn: {
    minWidth: 24,
    alignItems: 'center',
    padding: 4,
  },
  stepBtnText: { fontSize: 14, fontWeight: '700' },
  stepperInput: {
    minWidth: 56,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
});
