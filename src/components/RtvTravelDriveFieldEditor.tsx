import { Text, TextInput, View, StyleSheet } from 'react-native';

import { colors } from '../theme/colors';
import type { RtvTravelDriveFieldKey, RtvTravelDriveSettings } from '../types/rtvTravelDriveSettings';
import { RTV_TRAVEL_DRIVE_FIELD_GROUPS } from '../types/rtvTravelDriveSettings';

interface RtvTravelDriveFieldEditorProps {
  settings: RtvTravelDriveSettings;
  disabled?: boolean;
  onChange: (field: RtvTravelDriveFieldKey, value: string) => void;
}

function ValueInputRow({
  value,
  unit,
  disabled,
  keyboardType,
  onChangeText,
}: {
  value: string;
  unit: string;
  disabled?: boolean;
  keyboardType: 'decimal-pad' | 'number-pad';
  onChangeText: (text: string) => void;
}) {
  return (
    <View style={styles.optionRow}>
      <View style={[styles.optionBtn, styles.inputCell, disabled && styles.inputCellDisabled]}>
        <TextInput
          style={[styles.inputField, disabled && styles.inputFieldDisabled]}
          value={value}
          editable={!disabled}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          returnKeyType="done"
          selectTextOnFocus
        />
      </View>
      <View style={styles.unitSlot}>
        <Text style={styles.unitLabel}>{unit}</Text>
      </View>
    </View>
  );
}

export function RtvTravelDriveFieldEditor({ settings, disabled, onChange }: RtvTravelDriveFieldEditorProps) {
  return (
    <View style={styles.table}>
      {RTV_TRAVEL_DRIVE_FIELD_GROUPS.map((group, groupIndex) => (
        <View key={`group-${groupIndex}`}>
          {groupIndex > 0 ? <View style={styles.groupDivider} /> : null}
          {group.fields.map((field, fieldIndex) => (
            <View
              key={field.key}
              style={[styles.row, groupIndex === 0 && fieldIndex === 0 && styles.rowFirst]}
            >
              <View style={styles.col1}>
                <Text style={styles.labelText}>{field.label}</Text>
              </View>
              <View style={styles.valueZone}>
                <ValueInputRow
                  value={settings[field.key]}
                  unit={field.kind === 'speed' ? 'MPM' : 'mm/s'}
                  disabled={disabled}
                  keyboardType={field.kind === 'speed' ? 'decimal-pad' : 'number-pad'}
                  onChangeText={(text) => onChange(field.key, text)}
                />
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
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
  table: {
    width: '100%',
    alignSelf: 'stretch',
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  groupDivider: {
    height: 6,
    backgroundColor: colors.panel,
    borderTopWidth: 2,
    borderTopColor: colors.border,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    width: '100%',
    alignSelf: 'stretch',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowFirst: { borderTopWidth: 0 },
  col1: {
    ...cellBase,
    width: '40%',
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: colors.blue,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  valueZone: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.white,
    paddingHorizontal: 6,
    paddingVertical: 4,
    justifyContent: 'center',
    minHeight: 30,
  },
  labelText: { color: colors.white, fontSize: 10, fontWeight: '700' },
  optionRow: {
    flexDirection: 'row',
    gap: 4,
    width: '100%',
  },
  optionBtn: {
    flex: 1,
    minHeight: 28,
    paddingHorizontal: 4,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 3,
    backgroundColor: colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputCell: {
    backgroundColor: colors.white,
    alignItems: 'stretch',
  },
  inputCellDisabled: {
    backgroundColor: colors.panel,
  },
  inputField: {
    flex: 1,
    width: '100%',
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'left',
    padding: 0,
    margin: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  inputFieldDisabled: {
    color: colors.textMuted,
  },
  unitSlot: {
    flex: 1,
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  unitLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
  },
});
