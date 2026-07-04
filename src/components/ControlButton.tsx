import { Pressable, StyleSheet, Text, ViewStyle } from 'react-native';

import { colors } from '../theme/colors';

interface ControlButtonProps {
  label: string;
  onPress?: () => void;
  tone?: 'default' | 'yellow' | 'red' | 'blue';
  disabled?: boolean;
  style?: ViewStyle;
}

const toneStyles = {
  default: { bg: colors.panel, fg: colors.text },
  yellow: { bg: colors.yellow, fg: colors.black },
  red: { bg: colors.red, fg: colors.white },
  blue: { bg: colors.blue, fg: colors.white },
};

export function ControlButton({
  label,
  onPress,
  tone = 'default',
  disabled,
  style,
}: ControlButtonProps) {
  const palette = toneStyles[tone];
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 36,
    minWidth: 72,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
});
