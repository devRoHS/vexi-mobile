import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';

import { colors } from '../theme/colors';

interface ManualActionButtonProps {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  accent?: boolean;
  style?: ViewStyle;
}

export function ManualActionButton({
  label,
  onPress,
  disabled,
  accent = false,
  style,
}: ManualActionButtonProps) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        accent && styles.accent,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.label, accent && styles.accentLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 36,
    minWidth: 72,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.manualActionBg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accent: {
    borderColor: colors.vexiTeal,
    backgroundColor: colors.white,
  },
  pressed: {
    backgroundColor: colors.manualActionPressed,
    borderColor: colors.vexiTealDark,
  },
  disabled: {
    opacity: 0.45,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  accentLabel: {
    color: colors.vexiTealDark,
  },
});
