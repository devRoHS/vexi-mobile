import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { NavigationContainer } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';

import { ExpertNavigator } from './ExpertNavigator';
import { RemoteControlScreen } from '../screens/operator/RemoteControlScreen';
import { useDeviceStore } from '../stores/deviceStore';

export type RootStackParamList = {
  Remote: undefined;
  Expert: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

type RemoteScreenProps = NativeStackScreenProps<RootStackParamList, 'Remote'>;
type ExpertScreenProps = NativeStackScreenProps<RootStackParamList, 'Expert'>;

function RemoteScreen({ navigation }: RemoteScreenProps) {
  return <RemoteControlScreen onOpenExpert={() => navigation.navigate('Expert')} />;
}

function ExpertScreen({ navigation }: ExpertScreenProps) {
  return <ExpertNavigator onBack={() => navigation.goBack()} />;
}

export function RootNavigator() {
  const bootstrapServices = useDeviceStore((s) => s.bootstrapServices);

  useEffect(() => {
    bootstrapServices();
  }, [bootstrapServices]);

  return (
    <View style={styles.root}>
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName="Remote"
          screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
        >
          <Stack.Screen name="Remote" component={RemoteScreen} />
          <Stack.Screen name="Expert" component={ExpertScreen} />
        </Stack.Navigator>
      </NavigationContainer>
      <StatusBar style="auto" />
    </View>
  );
}

/** @deprecated RootNavigator 사용 */
export { ExpertNavigator as MainNavigator } from './ExpertNavigator';

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
