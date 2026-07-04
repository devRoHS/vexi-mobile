import { View } from 'react-native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';

import { subTabScreenOptions, subTabStyles } from '../../navigation/subTabNavigator';
import { RtvTransferOperationScreen } from './RtvTransferOperationScreen';

const Tab = createMaterialTopTabNavigator();

export function RtvOperationScreen() {
  return (
    <View style={subTabStyles.container}>
      <Tab.Navigator style={subTabStyles.tabs} screenOptions={subTabScreenOptions}>
        <Tab.Screen
          name="Transfer"
          component={RtvTransferOperationScreen}
          options={{ title: '반송 운전명령' }}
        />
      </Tab.Navigator>
    </View>
  );
}
