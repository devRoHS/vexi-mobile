import { ScrollView, StyleSheet, View } from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';

import { LabelValueGrid } from '../../components/LabelValueGrid';
import { subTabScreenOptions, subTabStyles } from '../../navigation/subTabNavigator';
import { useSubTabNavigatorSwipeHandlers } from '../../navigation/nestedTabSwipeContext';
import { useActiveEquipmentStatus } from '../../utils/useActiveEquipmentStatus';
import { RtvJobMonitorPanel } from './RtvJobMonitorPanel';

const Tab = createMaterialTopTabNavigator();

function JobStatusTab() {
  const status = useActiveEquipmentStatus();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <RtvJobMonitorPanel transfer={status.emsCargoJob} move={status.emsMoveJob} />
    </ScrollView>
  );
}

function TravelStatusTab() {
  const status = useActiveEquipmentStatus();
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <LabelValueGrid
        leftFields={[
          { label: '목적지 (mm)', value: status.targetPositionMm },
          { label: '목표속도 (MPM)', value: status.targetSpeed },
          { label: '정위치', value: status.stoStatus },
        ]}
        rightFields={[
          { label: '현재위치 (mm)', value: String(status.travelPositionMm) },
          { label: '현재속도 (MPM)', value: status.currentSpeed },
          { label: '원점확인', value: status.travelOrigin === 'confirmed' ? '확인' : '' },
        ]}
      />
      <View style={styles.sectionGap} />
      <LabelValueGrid
        leftFields={[
          {
            label: 'FD1 목적지',
            value: `${status.rtvDestFeeding1Station ?? '-'} / ${status.rtvDestFeeding1Position ?? '-'}`,
          },
          {
            label: 'FD2 현재위치',
            value: `${status.rtvFeeding2Station ?? '-'} / ${status.rtvFeeding2Position ?? '-'}`,
          },
          { label: '좌측이탈', value: status.cargoDerailLeft },
          {
            label: '피딩동작상태',
            value: status.rtvFeedingOperationState ?? '-',
            active: status.rtvFeedingOperationActive,
          },
        ]}
        rightFields={[
          {
            label: 'FD1 현재위치',
            value: `${status.currentStation} / ${status.rtvFeeding1Position ?? '-'}`,
          },
          { label: '화물적재', value: status.loadedCargoDetect },
          { label: '우측이탈', value: status.cargoDerailRight },
        ]}
      />
      <View style={styles.sectionGap} />
      <LabelValueGrid
        leftFields={[
          { label: '시작상태', value: status.startStatus },
          { label: '인버터', value: status.inverterConnected ? '접속' : '미접속' },
          { label: '안전플러그', value: status.rtvSafetyPlug ?? '-' },
          { label: '구간번호', value: String(status.rtvSectionNumber ?? '-') },
          { label: '시작위치 (mm)', value: String(status.rtvStartPositionMm ?? '-') },
        ]}
        rightFields={[
          { label: '비상정지', value: status.emergencySwitch },
          { label: '제어반 스위치', value: status.rtvControlPanelSwitch ?? '-' },
          { label: '감지상태', value: String(status.rtvDetectStatus ?? '-') },
          { label: '종료위치 (mm)', value: String(status.rtvEndPositionMm ?? '-') },
        ]}
      />
    </ScrollView>
  );
}

export function RtvMonitoringScreen() {
  const subTabSwipe = useSubTabNavigatorSwipeHandlers();

  return (
    <View style={subTabStyles.container}>
      <Tab.Navigator
        style={subTabStyles.tabs}
        screenOptions={subTabScreenOptions}
        {...subTabSwipe}
      >
        <Tab.Screen name="Travel" component={TravelStatusTab} options={{ title: '주행상태' }} />
        <Tab.Screen name="Job" component={JobStatusTab} options={{ title: '작업상태' }} />
      </Tab.Navigator>
    </View>
  );
}

const styles = StyleSheet.create({
  content: subTabStyles.content,
  sectionGap: {
    height: 12,
  },
});
