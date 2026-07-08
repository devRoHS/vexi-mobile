import { View } from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';

import { EmsLiftDriveSettingsEditor } from '../../components/EmsLiftDriveSettingsEditor';
import { EmsTravelDriveSettingsEditor } from '../../components/EmsTravelDriveSettingsEditor';
import { EmsPositionSettingsEditor } from '../../components/EmsPositionSettingsEditor';
import { useSubTabNavigatorSwipeHandlers } from '../../navigation/nestedTabSwipeContext';
import { subTabScreenOptions, subTabStyles } from '../../navigation/subTabNavigator';

const Tab = createMaterialTopTabNavigator();

function LiftDriveSettingsTab() {
  return <EmsLiftDriveSettingsEditor />;
}

function TravelDriveSettingsTab() {
  return <EmsTravelDriveSettingsEditor />;
}

function PositionSettingsTab() {
  return <EmsPositionSettingsEditor />;
}

export function EmsDeviceSettingsScreen() {
  const subTabSwipe = useSubTabNavigatorSwipeHandlers();

  return (
    <View style={subTabStyles.container}>
      <Tab.Navigator
        style={subTabStyles.tabs}
        screenOptions={subTabScreenOptions}
        {...subTabSwipe}
      >
        <Tab.Screen
          name="LiftDrive"
          component={LiftDriveSettingsTab}
          options={{ title: '승강드라이브 설정' }}
        />
        <Tab.Screen
          name="TravelDrive"
          component={TravelDriveSettingsTab}
          options={{ title: '주행드라이브 설정' }}
        />
        <Tab.Screen
          name="Position"
          component={PositionSettingsTab}
          options={{ title: '위치설정' }}
        />
      </Tab.Navigator>
    </View>
  );
}
