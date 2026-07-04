import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ManualJogTouchGuard } from '../../components/ManualJogTouchGuard';
import { RemotePadButton } from '../../components/operator/RemotePadButton';
import { OperatorConnectionCard } from '../../components/operator/OperatorConnectionCard';
import { ConnectionLamp } from '../../components/ConnectionLamp';
import { useDeviceStore } from '../../stores/deviceStore';
import { EMPTY_EQUIPMENT_STATUS } from '../../types/device';
import { resolveActiveDeviceType } from '../../utils/resolveActiveDeviceType';
import { formatMainErrorCode, isForceModeHighlighted, isSetupModeHighlighted, resolveEquipmentState } from '../../utils/equipmentStatusDisplay';
import { stopActiveManualJog } from '../../utils/manualJogController';
import { resolveOperatorErrorInfo } from '../../utils/operatorErrorInfo';
import { useManualJogActive } from '../../utils/useManualJogActive';
import { useRemoteJogBinding } from '../../utils/useRemoteJogBinding';
import {
  isRemoteAutoSideActive,
  remoteAutoManLabel,
  remoteSlowStopLabel,
  resolveRemoteAutoManAction,
  resolveRemoteSetupAction,
  remoteSetupLabel,
} from '../../utils/remoteControlCommands';

interface RemoteControlScreenProps {
  onOpenExpert: () => void;
}

function RemoteActionButton({
  title,
  subTitle,
  onPress,
  active = false,
  variant = 'default',
  style,
}: {
  title: string;
  subTitle?: string;
  onPress: () => void;
  active?: boolean;
  variant?: 'default' | 'emergency';
  style?: StyleProp<ViewStyle>;
}) {
  const isEmergency = variant === 'emergency';
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionButton,
        isEmergency && styles.actionButtonEmergency,
        active && !isEmergency && styles.actionButtonActive,
        style,
        pressed && styles.actionPressed,
      ]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.actionTitle,
          isEmergency && styles.actionTitleEmergency,
          active && !isEmergency && styles.actionTitleActive,
        ]}
      >
        {title}
      </Text>
      {subTitle ? (
        <Text
          style={[
            styles.actionSub,
            isEmergency && styles.actionSubEmergency,
            active && !isEmergency && styles.actionSubActive,
          ]}
        >
          {subTitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function RemoteControlScreen({ onOpenExpert }: RemoteControlScreenProps) {
  const sendControl = useDeviceStore((s) => s.sendControl);
  const status = useDeviceStore((s) =>
    s.activeDeviceId ? s.equipmentStatus[s.activeDeviceId] ?? EMPTY_EQUIPMENT_STATUS : undefined,
  );
  const connectionStatus = useDeviceStore((s) => s.connectionStatus);
  const activeDeviceId = useDeviceStore((s) => s.activeDeviceId);
  const draftType = useDeviceStore((s) => s.draftType);
  const devices = useDeviceStore((s) => s.devices);
  const activeType = resolveActiveDeviceType(activeDeviceId, devices, draftType);
  const isRtv = activeType === 'RTV';

  const [slowSpeed, setSlowSpeed] = useState(false);
  const jogActive = useManualJogActive();

  const fwdJog = useRemoteJogBinding('fwd', slowSpeed);
  const revJog = useRemoteJogBinding('rev', slowSpeed);
  const catchJog = useRemoteJogBinding('catch', slowSpeed);
  const uncatchJog = useRemoteJogBinding('uncatch', slowSpeed);
  const upJog = useRemoteJogBinding('up', slowSpeed);
  const downJog = useRemoteJogBinding('down', slowSpeed);

  const isConnected = activeDeviceId ? connectionStatus[activeDeviceId] === 'connected' : false;
  const errorCode = formatMainErrorCode(status);
  const hasError = status?.abnormality === 'error';
  const errorInfo = resolveOperatorErrorInfo(errorCode, draftType, status?.abnormality ?? 'error');

  const autoMan = remoteAutoManLabel(status);
  const slowStop = remoteSlowStopLabel(slowSpeed);
  const autoManActive = isRemoteAutoSideActive(status);
  const isForceMode = isForceModeHighlighted(status);
  const isSetupMode = isSetupModeHighlighted(status);
  const setupBtn = remoteSetupLabel(status);

  useEffect(() => () => stopActiveManualJog(), []);

  const toggleAutoMan = () => {
    sendControl(resolveRemoteAutoManAction(status));
  };

  const toggleSlowStop = () => {
    setSlowSpeed((prev) => !prev);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>설비 리모콘</Text>
        <View style={styles.headerRight}>
          <ConnectionLamp />
          <Pressable style={styles.expertButton} onPress={onOpenExpert}>
            <Text style={styles.expertButtonText}>전문가</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEnabled={!jogActive}
        keyboardShouldPersistTaps="handled"
      >
        <ManualJogTouchGuard>
          <OperatorConnectionCard />

          <View style={styles.topRow}>
            <RemoteActionButton
              title={autoMan.title}
              subTitle={autoMan.subTitle}
              active={autoManActive}
              onPress={toggleAutoMan}
              style={styles.topButton}
            />
            <RemoteActionButton
              title={slowStop.title}
              subTitle={slowStop.subTitle}
              active={slowSpeed}
              onPress={toggleSlowStop}
              style={styles.topButton}
            />
          </View>

          <View style={styles.padSection}>
            <View style={styles.padAxisSlot}>
              <RemotePadButton label="▲" circular {...fwdJog} />
              <Text style={styles.padHint}>FWD</Text>
            </View>

            <View style={styles.padCrossRow}>
              <View style={styles.padSideColumn}>
                <RemotePadButton label="◀" circular style={styles.padSideButton} {...catchJog} />
                <Text style={styles.padSideLabel}>{isRtv ? '좌이동/L' : 'CATCH/L'}</Text>
              </View>

              <View style={styles.padCenterColumn}>
                <Pressable
                  style={({ pressed }) => [styles.centerCircle, pressed && styles.centerCirclePressed]}
                  onPress={() => sendControl('liftOriginSet')}
                >
                  <Text style={styles.centerText}>원점</Text>
                </Pressable>
                <View style={styles.padAxisSlot}>
                  <RemotePadButton label="▼" circular {...revJog} />
                  <Text style={styles.padHint}>REV</Text>
                </View>
              </View>

              <View style={styles.padSideColumn}>
                <RemotePadButton label="▶" circular style={styles.padSideButton} {...uncatchJog} />
                <Text style={styles.padSideLabel}>{isRtv ? '우이동/R' : 'UNCATCH/R'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.grid}>
            <View style={styles.gridRow}>
              <RemoteActionButton
                title="강제모드"
                subTitle={isForceMode ? 'ON' : 'OFF'}
                active={isForceMode}
                onPress={() => sendControl(isForceMode ? 'forceModeOff' : 'forceMode')}
                style={styles.gridCell}
              />
              <RemotePadButton
                label="UP/+"
                subLabel="승강 ↑"
                style={[styles.gridCell, styles.gridPadCell]}
                {...upJog}
              />
              <RemoteActionButton
                title="E.Stop"
                subTitle="비상정지"
                variant="emergency"
                onPress={() => sendControl('emergencyStop')}
                style={styles.gridCell}
              />
            </View>
            <View style={styles.gridRow}>
              <RemoteActionButton
                title={setupBtn.title}
                subTitle={setupBtn.subTitle}
                active={isSetupMode}
                onPress={() => sendControl(resolveRemoteSetupAction(status))}
                style={styles.gridCell}
              />
              <RemotePadButton
                label="DOWN/-"
                subLabel="승강 ↓"
                style={[styles.gridCell, styles.gridPadCell]}
                {...downJog}
              />
              <RemoteActionButton
                title="RESET"
                subTitle="Alarm Reset"
                onPress={() => sendControl('alarmReset')}
                style={styles.gridCell}
              />
            </View>
          </View>

          <View style={styles.statusCard}>
            <View style={styles.statusCardHeader}>
              <Text style={styles.cardTitle}>설비 상태</Text>
              {hasError ? (
                <View style={styles.errorBadge}>
                  <Text style={styles.errorBadgeText}>⚠ 에러 발생</Text>
                </View>
              ) : (
                <View style={styles.okBadge}>
                  <Text style={styles.okBadgeText}>
                    {isConnected ? resolveEquipmentState(status) : '미연결'}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.errorRow}>
              <Text style={styles.fieldLabel}>에러 코드</Text>
              <Text style={[styles.errorCode, !hasError && styles.errorCodeNormal]}>
                {hasError ? errorCode : '-'}
              </Text>
            </View>

            <View style={styles.errorRow}>
              <Text style={styles.fieldLabel}>에러 설명</Text>
              <Text style={styles.fieldValue}>{hasError ? errorInfo.title : '정상 동작 중'}</Text>
            </View>

            <View style={styles.errorRow}>
              <Text style={styles.fieldLabel}>추천 조치</Text>
              <Text style={styles.fieldValue}>
                {hasError ? errorInfo.action : '별도 조치가 필요하지 않습니다.'}
              </Text>
            </View>
          </View>
        </ManualJogTouchGuard>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={[styles.footerTab, styles.footerTabActive]}>
          <Text style={[styles.footerTabText, styles.footerTabTextActive]}>리모콘</Text>
        </Pressable>
        <Pressable style={styles.footerTab} onPress={onOpenExpert}>
          <Text style={styles.footerTabText}>전문가</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#111',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  expertButton: {
    borderWidth: 1,
    borderColor: '#33C1B1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  expertButtonText: {
    color: '#33C1B1',
    fontSize: 12,
    fontWeight: '700',
  },
  content: {
    paddingBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
    paddingHorizontal: 12,
    gap: 12,
  },
  topButton: {
    width: 120,
    flexGrow: 0,
    flexShrink: 0,
  },
  actionButton: {
    backgroundColor: '#ececec',
    borderRadius: 999,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#bdbdbd',
  },
  actionButtonActive: {
    backgroundColor: '#0066CC',
    borderColor: '#004999',
  },
  actionButtonEmergency: {
    backgroundColor: '#FFD700',
    borderColor: '#C8A000',
  },
  actionPressed: {
    opacity: 0.85,
  },
  actionTitle: {
    color: '#1a1a1a',
    fontSize: 12,
    fontWeight: '700',
  },
  actionTitleActive: {
    color: '#fff',
  },
  actionTitleEmergency: {
    color: '#1a1a1a',
  },
  actionSub: {
    marginTop: 2,
    color: '#555',
    fontSize: 9,
    fontWeight: '600',
  },
  actionSubActive: {
    color: '#e8f0ff',
  },
  actionSubEmergency: {
    color: '#404040',
  },
  padSection: {
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 4,
    gap: 2,
  },
  padAxisSlot: {
    alignItems: 'center',
    gap: 2,
  },
  padHint: {
    color: '#888',
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 12,
  },
  padCrossRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: 12,
  },
  padCenterColumn: {
    alignItems: 'center',
    gap: 4,
  },
  padSideColumn: {
    alignItems: 'center',
    gap: 2,
    width: 52,
  },
  padSideButton: {
    flexShrink: 0,
  },
  padSideLabel: {
    color: '#888',
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
  centerCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#2b2b2b',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#444',
    flexShrink: 0,
  },
  centerCirclePressed: {
    backgroundColor: '#3a3a3a',
    borderColor: '#33C1B1',
  },
  centerText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  grid: {
    paddingHorizontal: 12,
    marginTop: 12,
    gap: 8,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  gridCell: {
    flex: 1,
    minHeight: 52,
    maxHeight: 56,
  },
  gridPadCell: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    alignSelf: 'stretch',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  statusCard: {
    backgroundColor: '#1d1d1d',
    marginHorizontal: 16,
    marginTop: 20,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#333',
  },
  statusCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  cardTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  errorBadge: {
    backgroundColor: '#4a3600',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  errorBadgeText: {
    color: '#ffd54f',
    fontSize: 11,
    fontWeight: '700',
  },
  okBadge: {
    backgroundColor: '#1b3a2a',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  okBadgeText: {
    color: '#7dffb2',
    fontSize: 11,
    fontWeight: '700',
  },
  errorRow: {
    marginBottom: 12,
  },
  fieldLabel: {
    color: '#888',
    fontSize: 12,
    marginBottom: 4,
  },
  fieldValue: {
    color: '#fff',
    fontSize: 15,
    lineHeight: 21,
  },
  errorCode: {
    color: '#ff5555',
    fontSize: 28,
    fontWeight: '800',
  },
  errorCodeNormal: {
    color: '#666',
    fontSize: 24,
  },
  footer: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#2a2a2a',
    backgroundColor: '#161616',
  },
  footerTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  footerTabActive: {
    borderTopWidth: 2,
    borderTopColor: '#33C1B1',
  },
  footerTabText: {
    color: '#777',
    fontSize: 13,
    fontWeight: '700',
  },
  footerTabTextActive: {
    color: '#33C1B1',
  },
});
