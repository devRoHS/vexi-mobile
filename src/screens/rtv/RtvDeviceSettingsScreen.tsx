import { View } from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';

import { RtvTravelDriveSettingsEditor } from '../../components/RtvTravelDriveSettingsEditor';
import { RtvPositionSettingsEditor } from '../../components/RtvPositionSettingsEditor';
import { useSubTabNavigatorSwipeHandlers } from '../../navigation/nestedTabSwipeContext';
import { subTabScreenOptions, subTabStyles } from '../../navigation/subTabNavigator';

const Tab = createMaterialTopTabNavigator();

function TravelDriveSettingsTab() {
  return <RtvTravelDriveSettingsEditor />;
}

function PositionSettingsTab() {
  return <RtvPositionSettingsEditor />;
}

export function RtvDeviceSettingsScreen() {
  const subTabSwipe = useSubTabNavigatorSwipeHandlers();

  return (
    <View style={subTabStyles.container}>
      <Tab.Navigator
        style={subTabStyles.tabs}
        screenOptions={subTabScreenOptions}
        {...subTabSwipe}
      >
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
