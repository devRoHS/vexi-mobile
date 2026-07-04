import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable } from 'react-native-gesture-handler';

import { useHoldToRepeatJog } from '../../utils/useHoldToRepeatJog';

interface RemotePadButtonProps {
  label: string;
  onPress: () => void;
  onRelease?: () => void;
  style?: StyleProp<ViewStyle>;
  circular?: boolean;
  subLabel?: string;
}

export function RemotePadButton({
  label,
  onPress,
  onRelease,
  style,
  circular = false,
  subLabel,
}: RemotePadButtonProps) {
  const jog = useHoldToRepeatJog(onPress, onRelease);
  const jogEnabled = Boolean(onRelease);

  return (
    <Pressable
      delayPressIn={0}
      {...(jogEnabled
        ? { onPressIn: jog.startJog, onPressOut: jog.stopJog }
        : { onPress: jog.press ?? onPress })}
      style={({ pressed }) => [
        styles.button,
        circular && styles.circular,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.label, circular && styles.circularLabel]}>{label}</Text>
      {subLabel ? <Text style={styles.subLabel}>{subLabel}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#ececec',
    borderRadius: 999,
    minWidth: 52,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#bdbdbd',
  },
  circular: {
    width: 52,
    height: 52,
    minWidth: 52,
    minHeight: 52,
    borderRadius: 26,
  },
  pressed: {
    backgroundColor: '#d5d5d5',
    borderColor: '#33C1B1',
  },
  label: {
    color: '#1a1a1a',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  circularLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  subLabel: {
    marginTop: 1,
    color: '#555',
    fontSize: 9,
    fontWeight: '600',
    textAlign: 'center',
  },
});
