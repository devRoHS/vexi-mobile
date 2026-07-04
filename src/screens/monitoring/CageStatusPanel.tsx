import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { Panel } from '../../components/Panel';
import { colors } from '../../theme/colors';
import type { EquipmentStatus } from '../../types/device';
import {
  monitorValueActiveCellStyle,
  monitorValueActiveTextStyle,
} from '../../utils/monitorValueDisplay';
import { isCageSensorActive, isCageWarningSensor } from './cageStatusDisplay';

/** 1열 고정 폭(%). 행마다 자식 개수가 같도록 값은 항상 2번째 영역 안에서 분할 */
const COL1_WIDTH = '40%';

function valueHighlightStyles(label: string, value: string): {
  cell?: ViewStyle;
  text?: TextStyle;
} {
  if (!isCageSensorActive(value)) {
    return {};
  }
  if (isCageWarningSensor(label)) {
    return { cell: styles.valueCellWarning, text: styles.valueTextWarning };
  }
  return { cell: monitorValueActiveCellStyle, text: monitorValueActiveTextStyle };
}

function TableRow({
  label,
  value,
  value2,
  first,
  nested,
}: {
  label: string;
  value: string;
  value2?: string;
  first?: boolean;
  nested?: boolean;
}) {
  const dual = value2 != null;
  const primary = valueHighlightStyles(label, value);
  const secondary = value2 != null ? valueHighlightStyles(label, value2) : {};

  return (
    <View style={[styles.row, first && styles.rowFirst, nested && styles.rowNested]}>
      <View style={styles.col1}>
        <Text style={styles.labelText}>{label}</Text>
      </View>
      <View style={styles.valueZone}>
        {dual ? (
          <>
            <View style={[styles.valueHalf, primary.cell]}>
              <Text style={[styles.valueText, primary.text]}>{value}</Text>
            </View>
            <View style={[styles.valueHalf, styles.valueHalfDivider, secondary.cell]}>
              <Text style={[styles.valueText, secondary.text]}>{value2}</Text>
            </View>
          </>
        ) : (
          <View style={[styles.valueFull, primary.cell]}>
            <Text style={[styles.valueText, primary.text]}>{value}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function PairRow({
  left,
  right,
  first,
}: {
  left: { label: string; value: string };
  right: { label: string; value: string };
  first?: boolean;
}) {
  return (
    <View style={[styles.pairRow, first && styles.pairRowFirst]}>
      <View style={styles.pairHalf}>
        <TableRow nested label={left.label} value={left.value} />
      </View>
      <View style={styles.pairHalf}>
        <TableRow nested label={right.label} value={right.value} />
      </View>
    </View>
  );
}
export function CageStatusPanel({ status }: { status: EquipmentStatus }) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Panel title="화물 / 이탈">
        <View style={styles.panelTable}>
          <TableRow label="이탈화물 감지(좌)" value={status.cargoDerailLeft} first />
          <TableRow label="이탈화물 감지(우)" value={status.cargoDerailRight} />
          <TableRow label="적재화물 감지" value={status.loadedCargoDetect} />
        </View>
      </Panel>

      <Panel title="동작 / 위치">
        <View style={styles.panelTable}>
          <TableRow
            label="동작상태"
            value={status.cageOperationState}
            value2={status.cageOperationDetail}
            first
          />
          <TableRow label="위치 이동 번호" value={status.locationMoveNumber} />
        </View>
      </Panel>

      <Panel title="처킹 센서">
        <View style={styles.panelTable}>
          <PairRow
            first
            left={{ label: 'Alarm', value: status.cageAlarm }}
            right={{ label: 'Home', value: status.cageHome }}
          />
          <PairRow
            left={{ label: 'End', value: status.cageEnd }}
            right={{ label: '화물감지1', value: status.cargoDetect1 }}
          />
          <PairRow
            left={{ label: '화물감지2', value: status.cargoDetect2 }}
            right={{ label: '화물감지3', value: status.cargoDetect3 }}
          />
          <PairRow
            left={{ label: '비드감지1', value: status.beadDetect1 }}
            right={{ label: '비드감지2', value: status.beadDetect2 }}
          />
          <TableRow label="비드감지3" value={status.beadDetect3} />
        </View>
      </Panel>
    </ScrollView>
  );
}

const cellBase = {
  minWidth: 0,
  paddingHorizontal: 8,
  paddingVertical: 6,
  justifyContent: 'center' as const,
  minHeight: 30,
};

const styles = StyleSheet.create({
  content: { padding: 8, gap: 8 },
  panelTable: { width: '100%' },
  row: {
    flexDirection: 'row',
    width: '100%',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowFirst: { borderTopWidth: 0 },
  rowNested: { borderTopWidth: 0 },
  pairRow: {
    flexDirection: 'row',
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  pairRowFirst: { borderTopWidth: 0 },
  pairHalf: { flex: 1, minWidth: 0 },
  col1: {
    ...cellBase,
    width: COL1_WIDTH,
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: colors.blue,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  valueZone: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    backgroundColor: colors.white,
    minHeight: 30,
  },
  valueFull: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  valueHalf: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  valueHalfDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  labelText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  valueText: { fontSize: 10, fontWeight: '700', color: colors.text, textAlign: 'center' },
  valueCellWarning: {
    backgroundColor: '#FFE8E8',
  },
  valueTextWarning: {
    color: colors.redDark,
    fontWeight: '800',
  },
});
