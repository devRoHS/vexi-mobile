import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from '../theme/colors';
import { EMS_POSITION_COUNT } from '../types/emsPositionSettings';

const COLUMNS = 4;
const ROW_COUNT = Math.ceil(EMS_POSITION_COUNT / COLUMNS);

interface EmsPositionTableEditorProps {
  positions: readonly string[];
  disabled?: boolean;
  onChange: (id: number, value: string) => void;
}

function PositionCell({
  id,
  value,
  disabled,
  onChange,
  isLastColumn,
}: {
  id: number;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  isLastColumn: boolean;
}) {
  return (
    <View style={[styles.cell, isLastColumn && styles.cellLast]}>
      <View style={styles.cellId}>
        <Text style={styles.idText}>{id}</Text>
      </View>
      <View style={[styles.cellValue, disabled && styles.cellValueDisabled]}>
        <TextInput
          style={[styles.input, disabled && styles.inputDisabled]}
          value={value}
          editable={!disabled}
          onChangeText={onChange}
          keyboardType="numbers-and-punctuation"
          returnKeyType="done"
          selectTextOnFocus
        />
      </View>
    </View>
  );
}

export function EmsPositionTableEditor({ positions, disabled, onChange }: EmsPositionTableEditorProps) {
  return (
    <View style={styles.table}>
      <View style={[styles.row, styles.headerRow]}>
        {Array.from({ length: COLUMNS }, (_, column) => (
          <View key={`header-${column}`} style={[styles.headerCell, column === COLUMNS - 1 && styles.cellLast]}>
            <Text style={styles.headerText}>Position (mm)</Text>
          </View>
        ))}
      </View>

      {Array.from({ length: ROW_COUNT }, (_, rowIndex) => (
        <View key={`row-${rowIndex}`} style={styles.row}>
          {Array.from({ length: COLUMNS }, (_, column) => {
            const id = rowIndex * COLUMNS + column + 1;
            if (id > EMS_POSITION_COUNT) {
              return (
                <View
                  key={`empty-${column}`}
                  style={[styles.cell, styles.cellEmpty, column === COLUMNS - 1 && styles.cellLast]}
                />
              );
            }
            return (
              <PositionCell
                key={id}
                id={id}
                value={positions[id - 1] ?? '0'}
                disabled={disabled}
                onChange={(next) => onChange(id, next)}
                isLastColumn={column === COLUMNS - 1}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    width: '100%',
    alignSelf: 'stretch',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    width: '100%',
    alignSelf: 'stretch',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  headerRow: {
    borderTopWidth: 0,
  },
  headerCell: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.blue,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 6,
    minHeight: 28,
  },
  headerText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  cell: {
    flex: 1,
    minWidth: 0,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    overflow: 'hidden',
  },
  cellLast: {
    borderRightWidth: 0,
  },
  cellEmpty: {
    backgroundColor: colors.panel,
    minHeight: 52,
  },
  cellId: {
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  idText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
  },
  cellValue: {
    backgroundColor: colors.white,
    paddingHorizontal: 4,
    paddingVertical: 3,
    justifyContent: 'center',
    minHeight: 28,
  },
  cellValueDisabled: {
    backgroundColor: colors.panel,
  },
  input: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text,
    paddingVertical: 0,
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  inputDisabled: {
    color: colors.textMuted,
  },
});
