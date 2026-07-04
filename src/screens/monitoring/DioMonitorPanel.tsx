import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Panel } from '../../components/Panel';
import type { IoSignalBank } from '../../data/emsIoSignalCatalog';
import { EMS_DI_BANKS, EMS_DO_BANKS } from '../../data/emsIoSignalCatalog';
import {
  EMS_DI_ABSOLUTE_INDEX,
  EMS_DO_ABSOLUTE_INDEX,
  EMS_IO_ACTIVE_BYTE_COUNT,
  ioSignalLabel,
  isIoSignalOn,
} from '../../protocol/emsIoStatus';
import { colors } from '../../theme/colors';
import {
  isMonitorValueActive,
  monitorValueActiveCellStyle,
  monitorValueActiveTextStyle,
} from '../../utils/monitorValueDisplay';

type DioKind = 'DI' | 'DO';

const KIND_CONFIG: Record<
  DioKind,
  { title: string; banks: IoSignalBank[]; baseIndex: number; labelBg: string }
> = {
  DI: {
    title: 'Input',
    banks: EMS_DI_BANKS,
    baseIndex: EMS_DI_ABSOLUTE_INDEX,
    labelBg: colors.blue,
  },
  DO: {
    title: 'Output',
    banks: EMS_DO_BANKS,
    baseIndex: EMS_DO_ABSOLUTE_INDEX,
    labelBg: '#6D8B3E',
  },
};

function BankSelector({
  banks,
  selectedIndex,
  onSelect,
}: {
  banks: IoSignalBank[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  return (
    <View style={styles.bankRow}>
      {banks.map((bank, index) => {
        const active = index === selectedIndex;
        return (
          <Pressable
            key={bank.id}
            onPress={() => onSelect(index)}
            style={[styles.bankButton, active && styles.bankButtonActive]}
          >
            <Text style={[styles.bankButtonText, active && styles.bankButtonTextActive]}>
              {bank.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function RawByteSummary({ bytes, baseIndex }: { bytes: number[]; baseIndex: number }) {
  const activeBytes = bytes.slice(0, EMS_IO_ACTIVE_BYTE_COUNT);
  return (
    <View style={styles.rawRow}>
      {activeBytes.map((value, index) => (
        <Text key={baseIndex + index} style={styles.rawText}>
          {baseIndex + index}: {value.toString(16).padStart(2, '0').toUpperCase()}
        </Text>
      ))}
    </View>
  );
}

function SignalRow({
  no,
  name,
  value,
  labelBg,
  first,
}: {
  no: number;
  name: string;
  value: string;
  labelBg: string;
  first?: boolean;
}) {
  const active = isMonitorValueActive(value);
  return (
    <View style={[styles.row, first && styles.rowFirst]}>
      <View style={styles.noCell}>
        <Text style={styles.noText}>No {no}</Text>
      </View>
      <View style={[styles.nameCell, { backgroundColor: labelBg }]}>
        <Text style={styles.nameText}>{name}</Text>
      </View>
      <View style={[styles.statusCell, active && monitorValueActiveCellStyle]}>
        <Text style={[styles.statusText, active && monitorValueActiveTextStyle]}>{value}</Text>
      </View>
    </View>
  );
}

export function DioMonitorPanel({ kind, bytes }: { kind: DioKind; bytes: number[] }) {
  const config = KIND_CONFIG[kind];
  const [bankIndex, setBankIndex] = useState(0);
  const bank = config.banks[bankIndex];

  const rows = useMemo(
    () =>
      bank.names.map((name, index) => {
        const signalId = bank.startSignalId + index;
        const on = isIoSignalOn(bytes, signalId);
        return {
          no: index + 1,
          name,
          value: ioSignalLabel(on),
        };
      }),
    [bank, bytes],
  );

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Panel title={config.title}>
        <BankSelector banks={config.banks} selectedIndex={bankIndex} onSelect={setBankIndex} />
        <RawByteSummary bytes={bytes} baseIndex={config.baseIndex} />
        <View style={styles.table}>
          {rows.map((row, index) => (
            <SignalRow
              key={`${bank.id}-${row.no}`}
              no={row.no}
              name={row.name}
              value={row.value}
              labelBg={config.labelBg}
              first={index === 0}
            />
          ))}
        </View>
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 8 },
  bankRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 4,
  },
  bankButton: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  bankButtonActive: {
    backgroundColor: colors.tabActive,
    borderColor: colors.blue,
  },
  bankButtonText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
  },
  bankButtonTextActive: {
    color: colors.text,
  },
  rawRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 8,
    paddingBottom: 6,
  },
  rawText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textMuted,
  },
  table: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    minHeight: 28,
  },
  rowFirst: {
    borderTopWidth: 0,
  },
  noCell: {
    width: 44,
    backgroundColor: colors.panelDark,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  noText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  nameCell: {
    flex: 1,
    minWidth: 0,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  nameText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.white,
  },
  statusCell: {
    width: 52,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text,
  },
});
