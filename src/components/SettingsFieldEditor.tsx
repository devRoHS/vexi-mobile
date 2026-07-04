import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors } from '../theme/colors';
import type { AxisDeviceSettings } from '../types/deviceSettings';
import {
  OFFSET_BATCH_OPTIONS,
  ORIGIN_REFERENCE_OPTIONS,
  offsetValueForInput,
  sanitizeOffsetInput,
  settingsFieldsForAxis,
  type AxisSettingsFieldKey,
  type SettingsAxis,
} from '../types/deviceSettingsFields';

interface SettingsFieldEditorProps {
  axis: SettingsAxis;
  settings: AxisDeviceSettings;
  disabled?: boolean;
  onChange: (field: AxisSettingsFieldKey, value: string) => void;
}

function OptionToggle({
  value,
  options,
  disabled,
  onSelect,
}: {
  value: string;
  options: readonly string[];
  disabled?: boolean;
  onSelect: (next: string) => void;
}) {
  return (
    <View style={styles.optionRow}>
      {options.map((option) => {
        const active = value === option;
        return (
          <Pressable
            key={option}
            disabled={disabled}
            onPress={() => onSelect(option)}
            style={[styles.optionBtn, active && styles.optionBtnActive, disabled && styles.optionBtnDisabled]}
          >
            <Text style={[styles.optionBtnText, active && styles.optionBtnTextActive]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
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
  keyboardType: 'decimal-pad' | 'numbers-and-punctuation';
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

function EditorRow({
  label,
  first,
  children,
}: {
  label: string;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[styles.row, first && styles.rowFirst]}>
      <View style={styles.col1}>
        <Text style={styles.labelText}>{label}</Text>
      </View>
      <View style={styles.valueZone}>{children}</View>
    </View>
  );
}

export function SettingsFieldEditor({ axis, settings, disabled, onChange }: SettingsFieldEditorProps) {
  const fields = settingsFieldsForAxis(axis);

  return (
    <View style={styles.table}>
      {fields.map((field, index) => (
        <EditorRow key={field.key} label={field.label} first={index === 0}>
          {field.kind === 'origin' ? (
            <OptionToggle
              value={settings.originReference}
              options={ORIGIN_REFERENCE_OPTIONS}
              disabled={disabled}
              onSelect={(next) => onChange('originReference', next)}
            />
          ) : field.kind === 'batch' ? (
            <OptionToggle
              value={settings.offsetBatchOption}
              options={OFFSET_BATCH_OPTIONS}
              disabled={disabled}
              onSelect={(next) => onChange('offsetBatchOption', next)}
            />
          ) : field.kind === 'offset' ? (
            <ValueInputRow
              value={offsetValueForInput(settings[field.key])}
              unit="mm"
              disabled={disabled}
              keyboardType="numbers-and-punctuation"
              onChangeText={(text) => onChange(field.key, sanitizeOffsetInput(text))}
            />
          ) : (
            <ValueInputRow
              value={settings[field.key]}
              unit="MPM"
              disabled={disabled}
              keyboardType="decimal-pad"
              onChangeText={(text) => onChange(field.key, text)}
            />
          )}
        </EditorRow>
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
  optionBtnActive: {
    borderColor: colors.vexiTeal,
    backgroundColor: colors.white,
  },
  optionBtnDisabled: {
    opacity: 0.5,
  },
  optionBtnText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.textMuted,
    textAlign: 'center',
  },
  optionBtnTextActive: {
    color: colors.vexiTealDark,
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
