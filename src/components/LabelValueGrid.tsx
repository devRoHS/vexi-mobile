import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors } from '../theme/colors';
import {
  isMonitorValueActive,
  monitorValueActiveCellStyle,
  monitorValueActiveTextStyle,
} from '../utils/monitorValueDisplay';

export interface LabelValueField {
  label: string;
  value: string;
  span?: 1 | 2;
  /** true면 활성 값 스타일(배경·글자색) 적용 */
  active?: boolean;
}

interface LabelValueGridProps {
  leftFields: LabelValueField[];
  rightFields?: LabelValueField[];
  style?: ViewStyle;
}

function FieldRow({ label, value, span = 1, active }: LabelValueField) {
  const highlighted = active ?? isMonitorValueActive(value);
  return (
    <View style={[styles.row, span === 2 && styles.rowWide]}>
      <View style={styles.labelCell}>
        <Text style={styles.labelText}>{label}</Text>
      </View>
      <View
        style={[
          styles.valueCell,
          span === 2 && styles.valueCellWide,
          highlighted && monitorValueActiveCellStyle,
        ]}
      >
        <Text style={[styles.valueText, highlighted && monitorValueActiveTextStyle]}>{value}</Text>
      </View>
    </View>
  );
}

export function LabelValueGrid({ leftFields, rightFields, style }: LabelValueGridProps) {
  if (rightFields?.length) {
    const maxRows = Math.max(leftFields.length, rightFields.length);
    return (
      <View style={[styles.columns, style]}>
        <View style={styles.column}>
          {leftFields.map((field) => (
            <FieldRow key={field.label} {...field} />
          ))}
        </View>
        <View style={styles.column}>
          {Array.from({ length: maxRows }).map((_, index) => {
            const field = rightFields[index];
            if (!field) {
              return <View key={`spacer-${index}`} style={styles.rowSpacer} />;
            }
            return <FieldRow key={field.label} {...field} />;
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={style}>
      {leftFields.map((field) => (
        <FieldRow key={field.label} {...field} />
      ))}
    </View>
  );
}

interface SplitRow {
  left: LabelValueField;
  right: LabelValueField;
}

export function LabelValueSplitRows({ rows, style }: { rows: SplitRow[]; style?: ViewStyle }) {
  return (
    <View style={style}>
      {rows.map((row) => (
        <View key={`${row.left.label}-${row.right.label}`} style={styles.splitRow}>
          <FieldRow {...row.left} />
          <FieldRow {...row.right} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  columns: {
    flexDirection: 'row',
    gap: 4,
  },
  column: {
    flex: 1,
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    minHeight: 28,
  },
  rowWide: {
    width: '100%',
  },
  rowSpacer: {
    minHeight: 28,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 4,
  },
  labelCell: {
    flex: 1.1,
    backgroundColor: colors.blue,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  labelText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
  },
  valueCell: {
    flex: 0.9,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  valueCellWide: {
    flex: 1.9,
  },
  valueText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '700',
  },
});
