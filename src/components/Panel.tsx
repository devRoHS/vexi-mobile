import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/colors';

interface PanelProps {
  title?: string;
  children: ReactNode;
  flex?: number;
  /** 수동조작 등 — 틸 타이틀만 강조, 배경은 기본 패널 */
  accentTitle?: boolean;
}

export function Panel({ title, children, flex, accentTitle }: PanelProps) {
  return (
    <View style={[styles.panel, flex ? { flex } : undefined]}>
      {title ? <Text style={[styles.title, accentTitle && styles.titleAccent]}>{title}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 6,
    marginBottom: 6,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    color: colors.text,
  },
  titleAccent: {
    color: colors.vexiTealDark,
  },
});
