import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';

export function CommTraceBar() {
  const lastTxLog = useDeviceStore((s) => s.lastTxLog);

  if (!lastTxLog) {
    return (
      <View style={styles.emptyBar}>
        <Text style={styles.emptyText}>TX 없음 — 버튼을 누르면 송신 hex가 여기 표시됩니다</Text>
      </View>
    );
  }

  const delivered =
    lastTxLog.delivered === false ? ' · UDP 미송신' : lastTxLog.delivered === true ? ' · 송신됨' : '';

  return (
    <View style={styles.bar}>
      <Text style={styles.meta} numberOfLines={1}>
        TX {lastTxLog.label ? `[${lastTxLog.label}] ` : ''}
        {lastTxLog.timestamp} {lastTxLog.deviceId}
        {delivered}
      </Text>
      <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator>
        <Text style={styles.hex} selectable>
          {lastTxLog.hex}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#1e293b',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 4,
  },
  emptyBar: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.panelDark,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  emptyText: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: 'center',
  },
  meta: {
    fontSize: 10,
    fontWeight: '700',
    color: '#7dd3fc',
  },
  hex: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: '#e2e8f0',
  },
});
