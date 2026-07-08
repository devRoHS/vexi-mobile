import { View } from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';

import { subTabScreenOptions, subTabStyles } from '../../navigation/subTabNavigator';
import { useSubTabNavigatorSwipeHandlers } from '../../navigation/nestedTabSwipeContext';
import { RtvTransferOperationScreen } from './RtvTransferOperationScreen';

const Tab = createMaterialTopTabNavigator();

export function RtvOperationScreen() {
  const subTabSwipe = useSubTabNavigatorSwipeHandlers();

  return (
    <View style={subTabStyles.container}>
      <Tab.Navigator
        style={subTabStyles.tabs}
        screenOptions={subTabScreenOptions}
        {...subTabSwipe}
      >
        <Tab.Screen
          name="Transfer"
          component={RtvTransferOperationScreen}
          options={{ title: '반송 운전명령' }}
        />
      </Tab.Navigator>
    </View>
  );
}
