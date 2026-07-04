import { useCallback, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { ManualActionButton } from '../../components/ManualActionButton';
import { ManualPadButton } from '../../components/ManualPadButton';
import { DirectionalPad } from '../../components/DirectionalPad';
import { Panel } from '../../components/Panel';
import type { ControlCommand } from '../../protocol/packet';
import { useDeviceStore } from '../../stores/deviceStore';
import { colors } from '../../theme/colors';
import { useActiveEquipmentStatus } from '../../utils/useActiveEquipmentStatus';
import { stopActiveManualJog } from '../../utils/manualJogController';
import { useManualJogBinding } from '../../utils/useManualJogBinding';

/** D-Pad 좌/우 = 주행(Travel), 상/하 = 승강(Lift) */
const lowSpeedCommands = {
  up: { caption: 'L-UP\n상승', command: 'liftUpLow' as ControlCommand },
  back: { caption: 'L-BACK\n후진', command: 'travelBackLow' as ControlCommand },
  fwd: { caption: 'L-FWD\n전진', command: 'travelFwdLow' as ControlCommand },
  dn: { caption: 'L-DN\n하강', command: 'liftDnLow' as ControlCommand },
};

const medSpeedCommands = {
  up: { caption: 'M-UP\n상승', command: 'liftUpMed' as ControlCommand },
  back: { caption: 'M-BACK\n후진', command: 'travelBackMed' as ControlCommand },
  fwd: { caption: 'M-FWD\n전진', command: 'travelFwdMed' as ControlCommand },
  dn: { caption: 'M-DN\n하강', command: 'liftDnMed' as ControlCommand },
};

const positionCommands: { label: string; command: ControlCommand }[] = [
  { label: 'Home', command: 'cageHome' },
  { label: 'Position 1', command: 'cagePos1' },
  { label: 'Position 2', command: 'cagePos2' },
  { label: 'Position 3', command: 'cagePos3' },
  { label: 'Position 4', command: 'cagePos4' },
];

function originLabel(confirmed: boolean): string {
  return confirmed ? '확인' : '';
}

function AxisTable() {
  const status = useActiveEquipmentStatus();

  const columns = [
    {
      title: '주행',
      origin: originLabel(status.travelOrigin === 'confirmed'),
      position: String(status.travelPositionMm),
    },
    {
      title: '승강',
      origin: originLabel(status.liftOrigin === 'confirmed'),
      position: String(status.liftPositionMm),
    },
    {
      title: 'Chuck',
      origin: originLabel(status.chuckOrigin === 'confirmed'),
      position: '-',
    },
  ];

  return (
    <View style={styles.table}>
      <View style={styles.tableHeaderRow}>
        <View style={styles.rowLabelCell} />
        {columns.map((col) => (
          <View key={col.title} style={styles.headerCell}>
            <Text style={styles.headerText}>{col.title}</Text>
          </View>
        ))}
      </View>
      <View style={styles.tableRow}>
        <View style={styles.rowLabelCell}>
          <Text style={styles.rowLabel}>원점확인</Text>
        </View>
        {columns.map((col) => (
          <View key={`${col.title}-origin`} style={styles.valueCell}>
            <Text style={styles.valueText}>{col.origin}</Text>
          </View>
        ))}
      </View>
      <View style={styles.tableRow}>
        <View style={styles.rowLabelCell}>
          <Text style={styles.rowLabel}>현재위치값 (mm)</Text>
        </View>
        {columns.map((col) => (
          <View key={`${col.title}-pos`} style={styles.valueCell}>
            <Text style={styles.valueText}>{col.position}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function JogPadButton({
  command,
  ...rest
}: Omit<ComponentProps<typeof ManualPadButton>, 'onPress' | 'onRelease'> & {
  command: ControlCommand;
}) {
  const binding = useManualJogBinding(command);
  return <ManualPadButton {...rest} {...binding} />;
}

export function EmsManualOperationScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const stackSidePanel = windowWidth < 520;
  const sendControl = useDeviceStore((s) => s.sendControl);

  useFocusEffect(
    useCallback(() => () => stopActiveManualJog(), []),
  );

  const lowUp = useManualJogBinding(lowSpeedCommands.up.command);
  const lowBack = useManualJogBinding(lowSpeedCommands.back.command);
  const lowFwd = useManualJogBinding(lowSpeedCommands.fwd.command);
  const lowDn = useManualJogBinding(lowSpeedCommands.dn.command);
  const medUp = useManualJogBinding(medSpeedCommands.up.command);
  const medBack = useManualJogBinding(medSpeedCommands.back.command);
  const medFwd = useManualJogBinding(medSpeedCommands.fwd.command);
  const medDn = useManualJogBinding(medSpeedCommands.dn.command);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <AxisTable />

      <View style={styles.originRow}>
        <ManualActionButton
          label="승강(Lift) 원점설정"
          accent
          onPress={() => sendControl('liftOriginSet')}
          style={styles.originButtonHalf}
        />
        <ManualActionButton
          label="Chuck 원점설정"
          accent
          onPress={() => sendControl('chuckOriginSet')}
          style={styles.originButtonHalf}
        />
      </View>

      <View style={[styles.manualLayout, stackSidePanel && styles.manualLayoutStacked]}>
        <View style={styles.padRow}>
          <View style={styles.padCell}>
            <DirectionalPad
              title="저속 운전"
              up={{ caption: lowSpeedCommands.up.caption, ...lowUp }}
              down={{ caption: lowSpeedCommands.dn.caption, ...lowDn }}
              left={{ caption: lowSpeedCommands.back.caption, ...lowBack }}
              right={{ caption: lowSpeedCommands.fwd.caption, ...lowFwd }}
            />
          </View>

          <View style={styles.padCell}>
            <DirectionalPad
              title="중속 운전"
              up={{ caption: medSpeedCommands.up.caption, ...medUp }}
              down={{ caption: medSpeedCommands.dn.caption, ...medDn }}
              left={{ caption: medSpeedCommands.back.caption, ...medBack }}
              right={{ caption: medSpeedCommands.fwd.caption, ...medFwd }}
            />
          </View>
        </View>

        <View style={[styles.sideColumn, stackSidePanel && styles.sideColumnStacked]}>
          <Panel title="Chuck" accentTitle>
            <View style={styles.chuckGrid}>
              <JogPadButton
                command="chuckCatchLow"
                caption="(L) 저속 Catch"
                hideArrow
                style={styles.chuckButton}
              />
              <JogPadButton
                command="chuckUncatchLow"
                caption="(L) 저속 Uncatch"
                hideArrow
                style={styles.chuckButton}
              />
              <JogPadButton
                command="chuckCatchMed"
                caption="(M) 중속 Catch"
                hideArrow
                style={styles.chuckButton}
              />
              <JogPadButton
                command="chuckUncatchMed"
                caption="(M) 중속 Uncatch"
                hideArrow
                style={styles.chuckButton}
              />
            </View>
          </Panel>

          <Panel title="위치 이동" accentTitle>
            <View style={styles.positionGrid}>
              {positionCommands.map((cmd) => (
                <ManualActionButton
                  key={cmd.label}
                  label={cmd.label}
                  onPress={() => sendControl(cmd.command)}
                  style={styles.positionButton}
                />
              ))}
            </View>
          </Panel>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 8,
    gap: 8,
  },
  table: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabelCell: {
    width: 108,
    padding: 6,
    justifyContent: 'center',
    backgroundColor: colors.panelDark,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  rowLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },
  headerCell: {
    flex: 1,
    padding: 6,
    backgroundColor: colors.blue,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    alignItems: 'center',
  },
  headerText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  valueCell: {
    flex: 1,
    minHeight: 32,
    padding: 6,
    backgroundColor: colors.white,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    justifyContent: 'center',
  },
  valueText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  originRow: {
    flexDirection: 'row',
    gap: 6,
    width: '100%',
  },
  originButtonHalf: {
    flex: 1,
    minWidth: 0,
  },
  manualLayout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    width: '100%',
  },
  manualLayoutStacked: {
    flexDirection: 'column',
  },
  padRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minWidth: 0,
  },
  padCell: {
    flex: 1,
    minWidth: 0,
  },
  sideColumn: {
    width: 172,
    flexShrink: 0,
    gap: 8,
  },
  sideColumnStacked: {
    width: '100%',
    flexShrink: 1,
  },
  chuckGrid: {
    gap: 6,
  },
  chuckButton: {
    width: '100%',
  },
  positionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  positionButton: {
    width: '48%',
    minWidth: 0,
  },
});
