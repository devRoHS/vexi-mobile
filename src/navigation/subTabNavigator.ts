import { StyleSheet } from 'react-native';

import type { MaterialTopTabNavigationOptions } from '@react-navigation/material-top-tabs';

import { colors } from '../theme/colors';

export const subTabStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  tabs: { flex: 1 },
  tabBar: { backgroundColor: colors.panel, height: 34, elevation: 0, shadowOpacity: 0 },
  tabItem: { width: 'auto', paddingHorizontal: 10, minHeight: 34 },
  tabLabel: { fontSize: 11, fontWeight: '700', textTransform: 'none', margin: 0 },
  tabIndicator: { backgroundColor: colors.blue, height: 2 },
  content: { padding: 8, gap: 4 },
});

export const subTabScreenOptions: MaterialTopTabNavigationOptions = {
  tabBarScrollEnabled: true,
  tabBarStyle: subTabStyles.tabBar,
  tabBarItemStyle: subTabStyles.tabItem,
  tabBarLabelStyle: subTabStyles.tabLabel,
  tabBarActiveTintColor: colors.text,
  tabBarInactiveTintColor: colors.textMuted,
  tabBarIndicatorStyle: subTabStyles.tabIndicator,
};
