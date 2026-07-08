import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/colors';
import type { FleetLinkTone, FleetUnitSummary } from '../utils/fleetUnitDisplay';

interface FleetUnitCardProps {
  summary: FleetUnitSummary;
  selected?: boolean;
  onPress: () => void;
}

const linkToneStyles: Record<
  FleetLinkTone,
  { border: string; headerBg: string; badgeBg: string; badgeFg: string }
> = {
  active: {
    border: colors.vexiTealDark,
    headerBg: colors.vexiTealDark,
    badgeBg: colors.white,
    badgeFg: colors.vexiTealDark,
  },
  live: {
    border: colors.green,
    headerBg: colors.green,
    badgeBg: colors.white,
    badgeFg: colors.green,
  },
  stale: {
    border: colors.yellow,
    headerBg: colors.yellow,
    badgeBg: colors.black,
    badgeFg: colors.yellow,
  },
  connecting: {
    border: colors.blue,
    headerBg: colors.blue,
    badgeBg: colors.white,
    badgeFg: colors.blue,
  },
  error: {
    border: colors.red,
    headerBg: colors.red,
    badgeBg: colors.white,
    badgeFg: colors.red,
  },
  offline: {
    border: colors.border,
    headerBg: colors.panelDark,
    badgeBg: colors.panel,
    badgeFg: colors.textMuted,
  },
};

export function FleetUnitCard({ summary, selected, onPress }: FleetUnitCardProps) {
  const palette = linkToneStyles[summary.linkTone];
  const borderColor = summary.isManualMode ? colors.blue : palette.border;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { borderColor },
        selected && styles.cardSelected,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
        <Text style={styles.unitNumber}>{summary.unitNumber}호기</Text>
        <View style={[styles.badge, { backgroundColor: palette.badgeBg }]}>
          <Text style={[styles.badgeText, { color: palette.badgeFg }]}>{summary.linkLabel}</Text>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={styles.stateText} numberOfLines={1}>
          {summary.equipmentState}
        </Text>
        <Text style={styles.metaText} numberOfLines={1}>
          ERR {summary.errorCode}
        </Text>
        <Text style={styles.metaText} numberOfLines={1}>
          Station {summary.station}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    borderWidth: 2,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: colors.white,
  },
  cardSelected: {
    shadowColor: colors.black,
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.92,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 4,
  },
  unitNumber: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 2,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
  },
  body: {
    paddingHorizontal: 6,
    paddingVertical: 5,
    gap: 2,
    minHeight: 52,
  },
  stateText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },
  metaText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
  },
});
