import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { ControlButton } from '../components/ControlButton';
import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';
import { isStatusPollHex } from '../utils/commTrace';
import { ConnectionSettingsPanel } from './ConnectionSettingsPanel';

type LogFilter = 'control' | 'tx' | 'rx' | 'all';

const filters: { id: LogFilter; label: string }[] = [
  { id: 'control', label: '제어 TX' },
  { id: 'tx', label: 'TX 전체' },
  { id: 'rx', label: 'RX' },
  { id: 'all', label: '전체' },
];

function matchesFilter(item: { direction: string; hex: string; label?: string }, filter: LogFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'rx') return item.direction === 'RX';
  if (filter === 'tx') return item.direction === 'TX';
  return item.direction === 'TX' && (Boolean(item.label) || !isStatusPollHex(item.hex));
}

export function CommunicationDataScreen() {
  const { commLogs, lastTxLog, lastRxLog, clearLogs } = useDeviceStore();
  const [filter, setFilter] = useState<LogFilter>('control');
  const [showSettings, setShowSettings] = useState(true);

  const filteredLogs = useMemo(
    () => commLogs.filter((item) => matchesFilter(item, filter)),
    [commLogs, filter],
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredLogs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>해당 필터 로그가 없습니다.</Text>}
        ListHeaderComponent={
          <>
            <Pressable style={styles.settingsToggle} onPress={() => setShowSettings((v) => !v)}>
              <Text style={styles.settingsToggleText}>
                {showSettings ? '▲ 통신설정 접기' : '▼ 통신설정 펼치기'}
              </Text>
            </Pressable>
            {showSettings ? <ConnectionSettingsPanel /> : null}

            <View style={styles.header}>
              <Text style={styles.title}>D. 통신 데이터</Text>
              <ControlButton label="로그 지우기" onPress={clearLogs} />
            </View>

            <View style={styles.pinned}>
              <Text style={styles.pinnedTitle}>최근 제어 TX</Text>
              {lastTxLog ? (
                <>
                  <Text style={styles.pinnedMeta}>
                    [{lastTxLog.label ?? '-'}] {lastTxLog.timestamp}
                    {lastTxLog.delivered === false ? ' · 미송신' : ' · 송신'}
                  </Text>
                  <Text style={styles.pinnedHex} selectable>
                    {lastTxLog.hex}
                  </Text>
                </>
              ) : (
                <Text style={styles.pinnedEmpty}>아직 제어 TX 없음</Text>
              )}
              {lastRxLog ? (
                <Text style={styles.pinnedRx} numberOfLines={2}>
                  최근 RX: {lastRxLog.timestamp} — {lastRxLog.hex.slice(0, 80)}…
                </Text>
              ) : null}
            </View>

            <View style={styles.filterRow}>
              {filters.map((f) => (
                <Pressable
                  key={f.id}
                  onPress={() => setFilter(f.id)}
                  style={[styles.filterChip, filter === f.id && styles.filterChipActive]}
                >
                  <Text style={[styles.filterLabel, filter === f.id && styles.filterLabelActive]}>
                    {f.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        }
        renderItem={({ item }) => (
          <View style={[styles.logItem, item.direction === 'TX' && styles.logItemTx]}>
            <Text style={styles.logMeta}>
              {item.timestamp} [{item.direction}]
              {item.label ? ` ${item.label}` : ''} {item.deviceId}
              {item.delivered === false ? ' (미송신)' : ''}
            </Text>
            <Text style={styles.logHex} selectable>
              {item.hex}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 8,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  pinned: {
    margin: 8,
    padding: 8,
    backgroundColor: '#1e293b',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  pinnedTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7dd3fc',
  },
  pinnedMeta: {
    fontSize: 10,
    color: '#cbd5e1',
  },
  pinnedHex: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: '#f8fafc',
  },
  pinnedEmpty: {
    fontSize: 10,
    color: colors.textMuted,
  },
  pinnedRx: {
    fontSize: 9,
    color: '#94a3b8',
    marginTop: 4,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
    borderRadius: 4,
  },
  filterChipActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  filterLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.text,
  },
  filterLabelActive: {
    color: colors.white,
  },
  list: {
    padding: 8,
    paddingTop: 0,
    gap: 8,
  },
  logItem: {
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 8,
    marginBottom: 6,
  },
  logItemTx: {
    borderLeftWidth: 3,
    borderLeftColor: colors.blue,
  },
  logMeta: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  logHex: {
    fontSize: 10,
    fontFamily: 'monospace',
    color: colors.textMuted,
  },
  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: 24,
  },
  settingsToggle: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  settingsToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.blue,
    textAlign: 'center',
  },
});
