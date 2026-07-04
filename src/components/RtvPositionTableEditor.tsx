import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from '../theme/colors';
import { RTV_POSITION_COUNT } from '../types/rtvPositionSettings';

interface RtvPositionTableEditorProps {
  positions: readonly string[];
  disabled?: boolean;
  onChange: (id: number, value: string) => void;
}

const cellBase = {
  minWidth: 0,
  paddingHorizontal: 8,
  paddingVertical: 6,
  justifyContent: 'center' as const,
  minHeight: 32,
};

function PositionRow({
  id,
  value,
  disabled,
  onChange,
}: {
  id: number;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.colId}>
        <Text style={styles.idText}>{id}</Text>
      </View>
      <View style={[styles.colValue, disabled && styles.colValueDisabled]}>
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

export function RtvPositionTableEditor({ positions, disabled, onChange }: RtvPositionTableEditorProps) {
  return (
    <View style={styles.table}>
      <View style={[styles.row, styles.rowFirst]}>
        <View style={[styles.colId, styles.headerCell]}>
          <Text style={styles.headerText}>Position ID</Text>
        </View>
        <View style={[styles.colValue, styles.headerCell]}>
          <Text style={styles.headerText}>Position (mm)</Text>
        </View>
      </View>

      {Array.from({ length: RTV_POSITION_COUNT }, (_, index) => {
        const id = index + 1;
        return (
          <PositionRow
            key={id}
            id={id}
            value={positions[index] ?? '0'}
            disabled={disabled}
            onChange={(next) => onChange(id, next)}
          />
        );
      })}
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
  rowFirst: {
    borderTopWidth: 0,
  },
  colId: {
    ...cellBase,
    width: '40%',
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: colors.blue,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    alignItems: 'center',
  },
  colValue: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.white,
    paddingHorizontal: 6,
    paddingVertical: 4,
    justifyContent: 'center',
    minHeight: 32,
  },
  colValueDisabled: {
    backgroundColor: colors.panel,
  },
  headerCell: {
    backgroundColor: colors.blue,
  },
  headerText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  idText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  input: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    paddingVertical: 2,
    textAlign: 'center',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  inputDisabled: {
    color: colors.textMuted,
  },
});
