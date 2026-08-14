import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { FleetUnitCard } from '../../components/FleetUnitCard';
import { Panel } from '../../components/Panel';
import { getEffectiveUnitCount, resolveApSsidForUnitCount } from '../../config/network';
import { useConnectedWifiProfile } from '../../hooks/useConnectedWifiProfile';
import { useDeviceStore } from '../../stores/deviceStore';
import { colors } from '../../theme/colors';
import {
  buildFleetUnitSummary,
  estimateFleetCycleSeconds,
  FLEET_UNIT_POLL_MS,
  resolveFleetStaleThresholdMs,
} from '../../utils/fleetUnitDisplay';

const COLUMNS = 4;

function makeFleetDeviceId(unitNumber: number): string {
  return `EMS-${unitNumber}`;
}

export function FleetOverviewScreen() {
  const { ssid: connectedSsid } = useConnectedWifiProfile(true);
  const draftConnectionMode = useDeviceStore((s) => s.draftConnectionMode);
  const draftRelaySiteId = useDeviceStore((s) => s.draftRelaySiteId);
  const draftRelayLineSlot = useDeviceStore((s) => s.draftRelayLineSlot);
  const draftSsid = useDeviceStore((s) => s.draftSsid);
  const apSsid = resolveApSsidForUnitCount(connectedSsid, draftSsid);
  const unitCount = getEffectiveUnitCount(
    'EMS',
    draftConnectionMode,
    draftRelaySiteId,
    apSsid,
    draftRelayLineSlot,
  );

  const activeDeviceId = useDeviceStore((s) => s.activeDeviceId);
  const connectionStatus = useDeviceStore((s) => s.connectionStatus);
  const equipmentStatus = useDeviceStore((s) => s.equipmentStatus);
  const fleetMonitoring = useDeviceStore((s) => s.fleetMonitoring);
  const fleetLastRxAt = useDeviceStore((s) => s.fleetLastRxAt);
  const startFleetMonitoring = useDeviceStore((s) => s.startFleetMonitoring);
  const stopFleetMonitoring = useDeviceStore((s) => s.stopFleetMonitoring);
  const connectFleetUnit = useDeviceStore((s) => s.connectFleetUnit);

  const cycleSeconds = estimateFleetCycleSeconds(unitCount, FLEET_UNIT_POLL_MS);
  const staleThresholdMs = resolveFleetStaleThresholdMs(unitCount, FLEET_UNIT_POLL_MS);
  const rowCount = Math.ceil(unitCount / COLUMNS);
  const [staleTick, setStaleTick] = useState(() => Date.now());

  useEffect(() => {
    if (!fleetMonitoring) {
      return;
    }
    const timer = setInterval(() => setStaleTick(Date.now()), 500);
    return () => clearInterval(timer);
  }, [fleetMonitoring]);

  const summaries = useMemo(
    () =>
      Array.from({ length: unitCount }, (_, index) => {
        const unitNumber = index + 1;
        const deviceId = makeFleetDeviceId(unitNumber);
        return buildFleetUnitSummary({
          unitNumber,
          deviceId,
          status: equipmentStatus[deviceId],
          activeDeviceId,
          connectionStatus: connectionStatus[deviceId],
          fleetMonitoring,
          lastRxAt: fleetLastRxAt[deviceId],
          unitCount,
          now: staleTick,
        });
      }),
    [
      unitCount,
      equipmentStatus,
      activeDeviceId,
      connectionStatus,
      fleetMonitoring,
      fleetLastRxAt,
      staleTick,
    ],
  );

  useFocusEffect(
    useCallback(() => {
      startFleetMonitoring();
      return () => {
        stopFleetMonitoring();
      };
    }, [
      startFleetMonitoring,
      stopFleetMonitoring,
      unitCount,
      apSsid,
      draftConnectionMode,
      draftRelaySiteId,
      draftRelayLineSlot,
    ]),
  );

  const activeUnit = useDeviceStore((s) => {
    if (!s.activeDeviceId) {
      return null;
    }
    const device = s.devices.find((d) => d.id === s.activeDeviceId);
    return device?.type === 'EMS' ? device.deviceId : null;
  });

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Panel title="설비 요약">
        <Text style={styles.hint}>
          이 탭에 있는 동안 AP에 연결된 EMS {unitCount}대 상태를 순환 조회합니다. 다른 탭으로
          이동하면 1:N 모니터링이 중지됩니다.
        </Text>
        <Text style={styles.hint}>카드를 누르면 해당 호기로 조작 연결됩니다.</Text>
        <Text style={styles.hint}>
          갱신 주기: 호기당 {FLEET_UNIT_POLL_MS}ms · 전체 약 {cycleSeconds}초 · 응답 지연 판정:{' '}
          {Math.round(staleThresholdMs / 100) / 10}초 미수신 (통신 환경에 따라 달라질 수 있음)
        </Text>
        {apSsid ? (
          <Text style={styles.meta}>Wi-Fi: {apSsid}</Text>
        ) : (
          <Text style={styles.warn}>Wi-Fi SSID를 확인할 수 없습니다. EMS AP 연결을 확인하세요.</Text>
        )}
        {activeUnit != null ? (
          <Text style={styles.activeLine}>조작 대상: EMS {activeUnit}호기</Text>
        ) : (
          <Text style={styles.activeLine}>조작 대상: 미선택 (카드를 눌러 연결)</Text>
        )}
      </Panel>

      <Panel title={`호기 현황 (${unitCount}대)`}>
        {Array.from({ length: rowCount }, (_, rowIndex) => (
          <View key={`fleet-row-${rowIndex}`} style={styles.row}>
            {Array.from({ length: COLUMNS }, (_, columnIndex) => {
              const summary = summaries[rowIndex * COLUMNS + columnIndex];
              if (!summary) {
                return <View key={`empty-${columnIndex}`} style={styles.cellEmpty} />;
              }
              const deviceId = makeFleetDeviceId(summary.unitNumber);
              return (
                <View key={deviceId} style={styles.cell}>
                  <FleetUnitCard
                    summary={summary}
                    selected={activeDeviceId === deviceId}
                    onPress={() => void connectFleetUnit(summary.unitNumber)}
                  />
                </View>
              );
            })}
          </View>
        ))}
      </Panel>

      <View style={styles.footerLegend}>
        <Text style={styles.footerHint}>● 조작 연결(청록): 선택 호기 — 제어·설정 가능</Text>
        <Text style={styles.footerHint}>● 모니터링(녹색): 상태 수신</Text>
        <Text style={styles.footerHint}>● 수동(파란 테두리): 수동 모드</Text>
        <Text style={styles.footerHint}>● 에러(적색): 설비 에러</Text>
        <Text style={styles.footerHint}>● 응답 지연(노랑): 순환 주기 내 미수신</Text>
        <Text style={styles.footerHint}>● 미응답(회색): 전원/통신 확인</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    alignSelf: 'stretch',
  },
  content: {
    padding: 8,
    gap: 8,
    flexGrow: 1,
  },
  hint: {
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 4,
  },
  meta: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  warn: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.red,
    marginBottom: 4,
  },
  activeLine: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.vexiTealDark,
  },
  row: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  cell: {
    flex: 1,
    minWidth: 0,
  },
  cellEmpty: {
    flex: 1,
    minWidth: 0,
  },
  footerLegend: {
    paddingHorizontal: 4,
    paddingBottom: 8,
    gap: 2,
  },
  footerHint: {
    fontSize: 10,
    color: colors.textMuted,
  },
});
