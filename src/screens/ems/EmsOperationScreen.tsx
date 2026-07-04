import { View } from 'react-native';

import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';



import { subTabScreenOptions, subTabStyles } from '../../navigation/subTabNavigator';

import { EmsManualOperationScreen } from './EmsManualOperationScreen';

import { EmsTransferOperationScreen } from './EmsTransferOperationScreen';



const Tab = createMaterialTopTabNavigator();



export function EmsOperationScreen() {

  return (

    <View style={subTabStyles.container}>

      <Tab.Navigator style={subTabStyles.tabs} screenOptions={subTabScreenOptions}>

        <Tab.Screen name="Manual" component={EmsManualOperationScreen} options={{ title: '수동 운전명령' }} />

        <Tab.Screen name="Transfer" component={EmsTransferOperationScreen} options={{ title: '반송 운전명령' }} />

      </Tab.Navigator>

    </View>

  );

}

