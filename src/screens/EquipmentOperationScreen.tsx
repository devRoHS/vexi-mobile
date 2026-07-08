import { StyleSheet, Text, View } from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';

import { subTabScreenOptions, subTabStyles } from '../navigation/subTabNavigator';
import { useSubTabNavigatorSwipeHandlers } from '../navigation/nestedTabSwipeContext';
import { EmsOperationScreen } from './ems/EmsOperationScreen';
import { RtvOperationScreen } from './rtv/RtvOperationScreen';
import { useDeviceStore } from '../stores/deviceStore';
import { resolveActiveDeviceType } from '../utils/resolveActiveDeviceType';
import { colors } from '../theme/colors';

const Tab = createMaterialTopTabNavigator();

function PlaceholderTab({ title }: { title: string }) {
  return (
    <View style={styles.placeholder}>
      <Text style={styles.placeholderText}>{title} (추후 구현)</Text>
    </View>
  );
}

function GenericOperationScreen({ draftType }: { draftType: string }) {
  const subTabSwipe = useSubTabNavigatorSwipeHandlers();

  return (
    <View style={subTabStyles.container}>
      <Tab.Navigator
        style={subTabStyles.tabs}
        screenOptions={subTabScreenOptions}
        {...subTabSwipe}
      >
        <Tab.Screen
          name="Manual"
          children={() => <PlaceholderTab title={`${draftType} 수동 운전명령`} />}
          options={{ title: '수동 운전명령' }}
        />
        <Tab.Screen
          name="Transfer"
          children={() => <PlaceholderTab title="반송 운전명령" />}
          options={{ title: '반송 운전명령' }}
        />
      </Tab.Navigator>
    </View>
  );
}

export function EquipmentOperationScreen() {
  const activeType = useDeviceStore((s) =>
    resolveActiveDeviceType(s.activeDeviceId, s.devices, s.draftType),
  );

  if (activeType === 'EMS') {
    return <EmsOperationScreen />;
  }
  if (activeType === 'RTV') {
    return <RtvOperationScreen />;
  }

  return <GenericOperationScreen draftType={activeType} />;
}

const styles = StyleSheet.create({
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panel,
    margin: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  placeholderText: {
    fontSize: 14,
    color: colors.textMuted,
  },
});
