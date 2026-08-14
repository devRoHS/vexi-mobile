import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  getConfiguredRelayAreasForLine,
  getConfiguredRelayLines,
  getRelayAreasForLine,
  getRelayLineSlotOptions,
  getRelayLineSlotUnitCount,
  getRelayServerIp,
  getRelaySite,
  type RelayArea,
  type RelayLine,
} from '../config/network';
import type { DeviceType } from '../types/device';

interface RelayConnectionSelectorsProps {
  draftRelayLine: RelayLine;
  draftRelayArea: RelayArea;
  draftRelaySiteId: string;
  draftRelayLineSlot: number;
  draftDeviceId: number;
  draftType: DeviceType;
  onFactoryLineChange: (line: RelayLine) => void;
  onAreaChange: (area: RelayArea) => void;
  onLineSlotChange: (lineSlot: number) => void;
  onUnitChange: (unitNumber: number) => void;
  variant?: 'panel' | 'compact';
}

function areaConfigured(line: RelayLine, area: RelayArea): boolean {
  const site = getRelaySite(`${line.toLowerCase()}-${area.toLowerCase()}`);
  return Boolean(site?.natConfigured && site.lineSlots.length > 0);
}

export function RelayConnectionSelectors({
  draftRelayLine,
  draftRelayArea,
  draftRelaySiteId,
  draftRelayLineSlot,
  draftDeviceId,
  draftType,
  onFactoryLineChange,
  onAreaChange,
  onLineSlotChange,
  onUnitChange,
  variant = 'panel',
}: RelayConnectionSelectorsProps) {
  const lines = getConfiguredRelayLines();
  const areas = getRelayAreasForLine(draftRelayLine);
  const lineSlotOptions = getRelayLineSlotOptions(draftRelaySiteId);
  const unitCount = getRelayLineSlotUnitCount(draftRelaySiteId, draftRelayLineSlot);
  const unitOptions = Array.from({ length: unitCount }, (_, index) => index + 1);
  const isSrm = draftType === 'SRM';
  const serverIp = getRelayServerIp(draftRelaySiteId);
  const selectedLine = lineSlotOptions.find((slot) => slot.lineSlot === draftRelayLineSlot);

  const styles = variant === 'compact' ? compactStyles : panelStyles;

  return (
    <View style={styles.root}>
      <Text style={styles.fieldLabel}>공장 라인</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
        {lines.map((line) => {
          const selected = draftRelayLine === line;
          return (
            <Pressable
              key={line}
              onPress={() => onFactoryLineChange(line)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{line}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.fieldLabel}>구역</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
        {areas.map((area) => {
          const selected = draftRelayArea === area;
          const enabled = areaConfigured(draftRelayLine, area);
          return (
            <Pressable
              key={area}
              disabled={!enabled}
              onPress={() => onAreaChange(area)}
              style={[styles.chip, selected && styles.chipSelected, !enabled && styles.chipDisabled]}
            >
              <Text
                style={[
                  styles.chipText,
                  selected && styles.chipTextSelected,
                  !enabled && styles.chipTextDisabled,
                ]}
              >
                {area}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {serverIp ? (
        <Text style={styles.hint}>서버 IP: {serverIp}</Text>
      ) : null}

      {!isSrm ? (
        <>
          <Text style={styles.fieldLabel}>라인</Text>
          {lineSlotOptions.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
              {lineSlotOptions.map((slot) => {
                const selected = draftRelayLineSlot === slot.lineSlot;
                return (
                  <Pressable
                    key={slot.lineSlot}
                    onPress={() => onLineSlotChange(slot.lineSlot)}
                    style={[styles.lineChip, selected && styles.lineChipSelected]}
                  >
                    <Text style={[styles.lineChipTitle, selected && styles.lineChipTitleSelected]}>
                      {slot.label}
                    </Text>
                    <Text style={[styles.lineChipSub, selected && styles.lineChipSubSelected]}>
                      :{slot.port}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <Text style={styles.warn}>
              {getConfiguredRelayAreasForLine(draftRelayLine).length === 0
                ? '선택한 공장 라인에 NAT 설정된 구역이 없습니다.'
                : '구역을 선택하세요.'}
            </Text>
          )}

          <Text style={styles.fieldLabel}>호기</Text>
          {unitOptions.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
              {unitOptions.map((unitNumber) => {
                const selected = draftDeviceId === unitNumber;
                return (
                  <Pressable
                    key={unitNumber}
                    onPress={() => onUnitChange(unitNumber)}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {unitNumber}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {selectedLine ? (
            <Text style={styles.hint}>
              {selectedLine.label} · {draftDeviceId}호기 · NAT :{selectedLine.port} · dstIndex{' '}
              {draftDeviceId}
            </Text>
          ) : null}
        </>
      ) : (
        <Text style={styles.hint}>SRM — 1대 고정</Text>
      )}
    </View>
  );
}

const panelStyles = StyleSheet.create({
  root: { gap: 2 },
  fieldLabel: { fontSize: 11, marginTop: 4, marginBottom: 4, color: '#666' },
  hint: { fontSize: 10, color: '#888', marginBottom: 4 },
  warn: { fontSize: 10, color: '#c44', marginBottom: 4 },
  chipScroll: { gap: 6, paddingBottom: 4 },
  chip: {
    minWidth: 36,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
  },
  chipSelected: { borderColor: '#2266cc', backgroundColor: '#e8f0ff' },
  chipDisabled: { opacity: 0.45 },
  chipText: { fontSize: 12, fontWeight: '700', color: '#444' },
  chipTextSelected: { color: '#2266cc' },
  chipTextDisabled: { color: '#999' },
  lineChip: {
    minWidth: 72,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#f5f5f5',
  },
  lineChipSelected: { borderColor: '#2266cc', backgroundColor: '#e8f0ff' },
  lineChipTitle: { fontSize: 12, fontWeight: '700', color: '#333' },
  lineChipTitleSelected: { color: '#2266cc' },
  lineChipSub: { fontSize: 9, color: '#888', marginTop: 2 },
  lineChipSubSelected: { color: '#5577aa' },
});

const compactStyles = StyleSheet.create({
  root: { gap: 2 },
  fieldLabel: { fontSize: 11, marginTop: 4, marginBottom: 4, color: '#888' },
  hint: { fontSize: 10, color: '#666', marginBottom: 4 },
  warn: { fontSize: 10, color: '#f88', marginBottom: 4 },
  chipScroll: { gap: 6, paddingBottom: 4 },
  chip: {
    minWidth: 36,
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#2a2a2a',
    alignItems: 'center',
  },
  chipSelected: { borderColor: '#33C1B1', backgroundColor: '#1a3a36' },
  chipDisabled: { opacity: 0.45 },
  chipText: { fontSize: 12, fontWeight: '700', color: '#bbb' },
  chipTextSelected: { color: '#33C1B1' },
  chipTextDisabled: { color: '#666' },
  lineChip: {
    minWidth: 72,
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#2a2a2a',
  },
  lineChipSelected: { borderColor: '#33C1B1', backgroundColor: '#1a3a36' },
  lineChipTitle: { fontSize: 12, fontWeight: '700', color: '#ddd' },
  lineChipTitleSelected: { color: '#33C1B1' },
  lineChipSub: { fontSize: 9, color: '#888', marginTop: 2 },
  lineChipSubSelected: { color: '#66d4c8' },
});
