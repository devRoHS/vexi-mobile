import { ScrollView, StyleSheet } from 'react-native';

import { LabelValueGrid } from '../../components/LabelValueGrid';
import { Panel } from '../../components/Panel';
import { useActiveEquipmentStatus } from '../../utils/useActiveEquipmentStatus';

export function SrmMonitoringScreen() {
  const status = useActiveEquipmentStatus();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Panel title="크레인 / 승강 상태">
        <LabelValueGrid
          leftFields={[
            { label: '승강위치 (mm)', value: String(status.liftPositionMm) },
            { label: '주행위치 (mm)', value: String(status.travelPositionMm) },
            { label: 'Gripper Action', value: String(status.gripperAction) },
            { label: '동작상태', value: status.operationMode },
          ]}
          rightFields={[
            { label: '정위치(승강)', value: status.liftOrigin === 'confirmed' ? '확인' : '미확인' },
            { label: '정위치(주행)', value: status.travelOrigin === 'confirmed' ? '확인' : '미확인' },
            { label: 'Busy', value: status.emsBusy ? 'Y' : 'N' },
            { label: 'Alarm', value: status.emsAlarm ? 'Y' : 'N' },
          ]}
        />
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 8, gap: 8 },
});
