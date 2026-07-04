import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/colors';
import { ManualPadButton, type ManualPadDirection } from './ManualPadButton';

interface PadAction {
  caption: string;
  onPress: () => void;
  onRelease?: () => void;
}

interface DirectionalPadProps {
  title: string;
  up: PadAction;
  down: PadAction;
  left: PadAction;
  right: PadAction;
}

function padButton(direction: ManualPadDirection, action: PadAction) {
  return (
    <ManualPadButton
      direction={direction}
      caption={action.caption}
      onPress={action.onPress}
      onRelease={action.onRelease}
      compact
      style={styles.padButton}
    />
  );
}

export function DirectionalPad({ title, up, down, left, right }: DirectionalPadProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.grid}>
        <View style={styles.row}>
          <View style={styles.spacer} />
          {padButton('up', up)}
          <View style={styles.spacer} />
        </View>
        <View style={styles.row}>
          {padButton('left', left)}
          <View style={styles.center} />
          {padButton('right', right)}
        </View>
        <View style={styles.row}>
          <View style={styles.spacer} />
          {padButton('down', down)}
          <View style={styles.spacer} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignSelf: 'stretch',
    backgroundColor: colors.manualPadSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    padding: 4,
  },
  title: {
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
    color: colors.text,
    textAlign: 'center',
  },
  grid: {
    gap: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: 3,
  },
  padButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
  },
  spacer: {
    flex: 1,
    minWidth: 0,
  },
  center: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 4,
    backgroundColor: colors.panelDark,
  },
});
