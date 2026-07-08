import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import type { MaterialTopTabNavigationOptions } from '@react-navigation/material-top-tabs';

import { QuickControlBar } from '../components/QuickControlBar';
import { CommTraceBar } from '../components/CommTraceBar';
import { ConnectionLamp } from '../components/ConnectionLamp';
import { CommunicationDataScreen } from '../screens/CommunicationDataScreen';
import { EquipmentOperationScreen } from '../screens/EquipmentOperationScreen';
import { FleetOverviewScreen } from '../screens/fleet/FleetOverviewScreen';
import { DeviceMonitoringScreen } from '../screens/monitoring/DeviceMonitoringScreen';
import { DeviceSettingsScreen } from '../screens/DeviceSettingsScreen';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
import { getUnitCountLimit } from '../config/network';
import {
  NestedTabSwipeProvider,
  useNestedTabSwipeState,
  useResetNestedTabSwipeOnBlur,
} from './nestedTabSwipeContext';
import { MAIN_TABS_WITH_SUB_SWIPE } from './subTabNavigator';
import { useDeviceStore } from '../stores/deviceStore';
import { colors } from '../theme/colors';
import { resolveActiveDeviceType } from '../utils/resolveActiveDeviceType';
import { resolveBottomInset } from '../utils/safeArea';

const MainTab = createMaterialTopTabNavigator();

const MainTabs = memo(function MainTabs() {
  const childSwiping = useNestedTabSwipeState();
  const resetSubTabSwipeOnBlur = useResetNestedTabSwipeOnBlur();
  const activeType = useDeviceStore((s) =>
    resolveActiveDeviceType(s.activeDeviceId, s.devices, s.draftType),
  );
  const unitCount = useDeviceStore((s) =>
    getUnitCountLimit('EMS', s.connectedWifiSsid ?? s.draftSsid),
  );
  const showFleetOverview = activeType === 'EMS' && unitCount > 1;
  const showOutputTest = activeType !== 'RTV';

  const mainTabScreenOptions = ({
    route,
  }: {
    route: { name: string };
  }): MaterialTopTabNavigationOptions => ({
    tabBarScrollEnabled: true,
    tabBarStyle: styles.mainTabBar,
    tabBarLabelStyle: styles.mainTabLabel,
    tabBarActiveTintColor: colors.text,
    tabBarInactiveTintColor: colors.textMuted,
    tabBarIndicatorStyle: styles.mainTabIndicator,
    swipeEnabled: MAIN_TABS_WITH_SUB_SWIPE.has(route.name) ? !childSwiping : true,
  });

  return (
    <MainTab.Navigator
      screenOptions={mainTabScreenOptions}
      screenListeners={{
        blur: resetSubTabSwipeOnBlur,
      }}
    >
      {showFleetOverview ? (
        <MainTab.Screen
          name="Fleet"
          component={FleetOverviewScreen}
          options={{ title: '0. 설비 요약' }}
        />
      ) : null}
      <MainTab.Screen
        name="Monitoring"
        component={DeviceMonitoringScreen}
        options={{ title: 'A. 장치 모니터링' }}
      />
      <MainTab.Screen
        name="Operation"
        component={EquipmentOperationScreen}
        options={{ title: 'B. 장비 운전조작' }}
      />
      <MainTab.Screen
        name="Setup"
        component={DeviceSettingsScreen}
        options={{ title: 'C. 장치 설정' }}
      />
      <MainTab.Screen
        name="Communication"
        component={CommunicationDataScreen}
        options={{ title: 'D. 통신 데이터' }}
      />
      {showOutputTest ? (
        <MainTab.Screen
          name="OutputTest"
          children={() => <PlaceholderScreen title="E. 출력 시험" />}
          options={{ title: 'E. 출력 시험' }}
        />
      ) : null}
    </MainTab.Navigator>
  );
});

function ExpertTitleBar({ onBack }: { onBack: () => void }) {
  const activeDeviceId = useDeviceStore((s) => s.activeDeviceId);
  const activeType = useDeviceStore((s) => {
    if (!s.activeDeviceId) {
      return s.draftType;
    }
    return s.devices.find((d) => d.id === s.activeDeviceId)?.type ?? s.draftType;
  });
  const activeUnit = useDeviceStore((s) => {
    if (!s.activeDeviceId) {
      return s.draftDeviceId;
    }
    return s.devices.find((d) => d.id === s.activeDeviceId)?.deviceId ?? s.draftDeviceId;
  });
  const isConnected = useDeviceStore((s) =>
    s.activeDeviceId ? s.connectionStatus[s.activeDeviceId] === 'connected' : false,
  );
  const fwVersion = useDeviceStore((s) =>
    s.activeDeviceId ? s.equipmentStatus[s.activeDeviceId]?.version ?? '-' : '-',
  );

  const unitLabel = `${activeType} ${activeUnit}호기`;

  return (
    <View style={styles.titleBar}>
      <View style={styles.titleLeft}>
        <Pressable onPress={onBack} style={styles.backButton}>
          <Text style={styles.backButtonText}>← 리모콘</Text>
        </Pressable>
        <Text style={styles.appTitle}>Vexi 전문가</Text>
      </View>
      <View style={styles.titleRight}>
        <ConnectionLamp />
        <Text style={[styles.unitLabel, isConnected && styles.unitLabelConnected]}>{unitLabel}</Text>
        <Text style={styles.fwLabel}>FW {fwVersion}</Text>
      </View>
    </View>
  );
}

interface ExpertNavigatorProps {
  onBack: () => void;
}

export function ExpertNavigator({ onBack }: ExpertNavigatorProps) {
  const insets = useSafeAreaInsets();
  const bottomInset = resolveBottomInset(insets.bottom);
  const stopFleetMonitoring = useDeviceStore((s) => s.stopFleetMonitoring);

  useEffect(() => () => stopFleetMonitoring(), [stopFleetMonitoring]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={[styles.appFrame, { paddingBottom: bottomInset }]}>
        <ExpertTitleBar onBack={onBack} />
        <View style={styles.body}>
          <NestedTabSwipeProvider>
            <MainTabs />
          </NestedTabSwipeProvider>
        </View>
        <CommTraceBar />
        <QuickControlBar />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  appFrame: {
    flex: 1,
  },
  titleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.panelDark,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  titleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  backButton: {
    paddingVertical: 4,
    paddingRight: 6,
  },
  backButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.blue,
  },
  appTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  titleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  unitLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  unitLabelConnected: {
    color: colors.vexiTealDark,
  },
  fwLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  mainTabBar: {
    backgroundColor: colors.header,
  },
  mainTabLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  mainTabIndicator: {
    backgroundColor: colors.blue,
    height: 3,
  },
});
