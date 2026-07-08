import { ScrollView, StyleSheet, View } from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';

import { ControlButton } from '../../components/ControlButton';
import { LabelValueGrid } from '../../components/LabelValueGrid';
import { subTabScreenOptions, subTabStyles } from '../../navigation/subTabNavigator';
import { useSubTabNavigatorSwipeHandlers } from '../../navigation/nestedTabSwipeContext';
import { useDeviceStore } from '../../stores/deviceStore';
import { useActiveEquipmentStatus } from '../../utils/useActiveEquipmentStatus';
import { CageStatusPanel } from './CageStatusPanel';
import { DioMonitorPanel } from './DioMonitorPanel';
import { EmsJobMonitorPanel } from './EmsJobMonitorPanel';
import { buildLiftMonitorFields, buildTravelMonitorFields } from './statusDisplay';

const Tab = createMaterialTopTabNavigator();

function JobStatusTab() {
  const status = useActiveEquipmentStatus();
  const sendJobCommand = useDeviceStore((s) => s.sendJobCommand);
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.jobLayout}>
        <View style={styles.jobPanelColumn}>
          <EmsJobMonitorPanel cargo={status.emsCargoJob} move={status.emsMoveJob} />
          <ControlButton
            label="작업삭제"
            style={styles.deleteButton}
            onPress={() => sendJobCommand({ type: 'deleteAll' })}
          />
        </View>
        <View style={styles.jobActionColumn}>
          <ControlButton
            label="Loader 1 강제완료"
            style={styles.forceButton}
            onPress={() => sendJobCommand({ type: 'forceCompleteLoader1' })}
          />
          <ControlButton
            label="Loader 2 강제완료"
            style={styles.forceButton}
            onPress={() => sendJobCommand({ type: 'forceCompleteLoader2' })}
          />
        </View>
      </View>
    </ScrollView>
  );
}

function TravelStatusTab() {
  const status = useActiveEquipmentStatus();
  const fields = buildTravelMonitorFields(status);
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <LabelValueGrid leftFields={fields.left} rightFields={fields.right} />
    </ScrollView>
  );
}

function LiftStatusTab() {
  const status = useActiveEquipmentStatus();
  const fields = buildLiftMonitorFields(status);
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <LabelValueGrid leftFields={fields.left} rightFields={fields.right} />
    </ScrollView>
  );
}

function CageStatusTab() {
  const status = useActiveEquipmentStatus();
  return <CageStatusPanel status={status} />;
}

function DiStatusTab() {
  const status = useActiveEquipmentStatus();
  return <DioMonitorPanel kind="DI" bytes={status.diBytes} />;
}

function DoStatusTab() {
  const status = useActiveEquipmentStatus();
  return <DioMonitorPanel kind="DO" bytes={status.doBytes} />;
}

export function EmsMonitoringScreen() {
  const subTabSwipe = useSubTabNavigatorSwipeHandlers();

  return (
    <View style={subTabStyles.container}>
      <Tab.Navigator
        style={subTabStyles.tabs}
        screenOptions={subTabScreenOptions}
        {...subTabSwipe}
      >
        <Tab.Screen name="Job" component={JobStatusTab} options={{ title: '작업상태' }} />
        <Tab.Screen name="Travel" component={TravelStatusTab} options={{ title: '주행상태' }} />
        <Tab.Screen name="Lift" component={LiftStatusTab} options={{ title: '승강상태' }} />
        <Tab.Screen name="Cage" component={CageStatusTab} options={{ title: '케이지상태' }} />
        <Tab.Screen name="DI" component={DiStatusTab} options={{ title: 'DI상태' }} />
        <Tab.Screen name="DO" component={DoStatusTab} options={{ title: 'DO상태' }} />
      </Tab.Navigator>
    </View>
  );
}

const styles = StyleSheet.create({
  content: subTabStyles.content,
  jobLayout: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start' },
  jobPanelColumn: { flex: 2, minWidth: 220, gap: 8 },
  jobActionColumn: { flex: 1, minWidth: 120, gap: 8 },
  deleteButton: { alignSelf: 'flex-start', minWidth: 120 },
  forceButton: { minHeight: 48 },
});
