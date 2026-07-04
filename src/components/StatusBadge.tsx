import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/colors';

interface StatusBadgeProps {
  label: string;
  tone?: 'green' | 'red' | 'blue' | 'gray' | 'yellow';
  compact?: boolean;
}

const toneMap = {
  green: { bg: colors.green, fg: colors.white },
  red: { bg: colors.red, fg: colors.white },
  blue: { bg: colors.blue, fg: colors.white },
  gray: { bg: colors.panelDark, fg: colors.text },
  yellow: { bg: colors.yellow, fg: colors.black },
};

export function StatusBadge({ label, tone = 'gray', compact }: StatusBadgeProps) {
  const palette = toneMap[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, compact && styles.compact]}>
      <Text style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: 72,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    minWidth: 56,
    paddingVertical: 2,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
