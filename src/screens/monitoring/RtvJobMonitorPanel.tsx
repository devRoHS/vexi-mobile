import { StyleSheet, Text, View } from 'react-native';

import { Panel } from '../../components/Panel';
import type { EmsCargoJobStatus, EmsMoveJobStatus } from '../../protocol/emsJob';
import { emptyEmsCargoJobStatus, emptyEmsMoveJobStatus } from '../../protocol/emsJob';
import { colors } from '../../theme/colors';

function FieldRow({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View style={[styles.row, first && styles.rowFirst]}>
      <View style={styles.labelCell}>
        <Text style={styles.labelText}>{label}</Text>
      </View>
      <View style={styles.valueCell}>
        <Text style={styles.valueText}>{value}</Text>
      </View>
    </View>
  );
}

function JobFieldList({ title, fields }: { title: string; fields: { label: string; value: string }[] }) {
  return (
    <Panel title={title}>
      {fields.map((field, index) => (
        <FieldRow key={field.label} label={field.label} value={field.value} first={index === 0} />
      ))}
    </Panel>
  );
}

const emptyTransfer = emptyEmsCargoJobStatus();
const emptyMove = emptyEmsMoveJobStatus();

interface RtvJobMonitorPanelProps {
  transfer?: EmsCargoJobStatus;
  move?: EmsMoveJobStatus;
}

export function RtvJobMonitorPanel({ transfer, move }: RtvJobMonitorPanelProps) {
  const transferJob = transfer ?? emptyTransfer;
  const moveJob = move ?? emptyMove;

  return (
    <View style={styles.container}>
      <JobFieldList
        title="피딩1 반송 작업"
        fields={[
          { label: '작업', value: transferJob.jobLabel },
          { label: 'FROM', value: transferJob.from },
          { label: 'TO', value: transferJob.to },
          { label: '처리상태', value: transferJob.processStatus },
          { label: '처리단계', value: transferJob.processStep },
        ]}
      />
      <JobFieldList
        title="피딩2 이동 작업"
        fields={[
          { label: '작업', value: moveJob.jobLabel },
          { label: 'FROM', value: moveJob.from },
          { label: 'TO', value: moveJob.to },
          { label: '처리상태', value: moveJob.processStatus },
          { label: '처리단계', value: moveJob.processStep },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  row: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowFirst: { borderTopWidth: 0 },
  labelCell: {
    flex: 1,
    backgroundColor: colors.blue,
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  labelText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  valueCell: {
    flex: 1.2,
    backgroundColor: colors.white,
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: 'center',
    minHeight: 30,
  },
  valueText: { fontSize: 10, fontWeight: '700', color: colors.text },
});
