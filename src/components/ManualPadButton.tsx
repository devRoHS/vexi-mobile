import { useCallback, useEffect, useRef } from 'react';
import { AppState, Image, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';

import {
  claimManualJog,
  createManualJogRepeatSession,
  releaseManualJog,
  type ManualJogRepeatSession,
} from '../utils/manualJogController';
import { colors } from '../theme/colors';

export type ManualPadDirection = 'up' | 'down' | 'left' | 'right';

const ROTATION: Record<ManualPadDirection, string> = {
  up: '180deg',
  down: '0deg',
  left: '90deg',
  right: '-90deg',
};

interface ManualPadButtonProps {
  direction?: ManualPadDirection;
  caption: string;
  onPress: () => void;
  onRelease?: () => void;
  style?: ViewStyle;
  hideArrow?: boolean;
  compact?: boolean;
}

export function ManualPadButton({
  direction = 'up',
  caption,
  onPress,
  onRelease,
  style,
  hideArrow = false,
  compact = false,
}: ManualPadButtonProps) {
  const repeatRef = useRef<ManualJogRepeatSession | null>(null);
  const activeRef = useRef(false);
  const onPressRef = useRef(onPress);
  const onReleaseRef = useRef(onRelease);

  useEffect(() => {
    onPressRef.current = onPress;
  }, [onPress]);

  useEffect(() => {
    onReleaseRef.current = onRelease;
  }, [onRelease]);

  const stopJogFnRef = useRef<() => void>(() => {});

  const stopJog = useCallback((sendRelease: boolean) => {
    if (!activeRef.current) {
      return;
    }

    activeRef.current = false;
    const session = repeatRef.current;
    repeatRef.current = null;
    session?.stop(sendRelease);
    releaseManualJog(stopJogFnRef.current);
  }, []);

  const stopJogFn = useCallback(() => stopJog(true), [stopJog]);
  stopJogFnRef.current = stopJogFn;

  const startJog = useCallback(() => {
    if (activeRef.current) {
      return;
    }

    activeRef.current = true;
    claimManualJog(stopJogFn);

    repeatRef.current = createManualJogRepeatSession(
      () => {
        if (!activeRef.current) {
          return;
        }
        onPressRef.current();
      },
      () => {
        onReleaseRef.current?.();
      },
    );
  }, [stopJogFn]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        stopJogFn();
      }
    });
    return () => {
      sub.remove();
      stopJogFn();
    };
  }, [stopJogFn]);

  const jogEnabled = Boolean(onRelease);

  return (
    <Pressable
      onPressIn={jogEnabled ? startJog : undefined}
      onPressOut={jogEnabled ? stopJogFn : undefined}
      onPress={jogEnabled ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.compactButton,
        hideArrow && styles.labelButton,
        pressed && styles.pressed,
        style,
      ]}
    >
      {hideArrow ? null : (
        <Image
          source={require('../../assets/ui/arrow-gray.png')}
          style={[
            styles.arrow,
            compact && styles.compactArrow,
            { transform: [{ rotate: ROTATION[direction] }] },
          ]}
          resizeMode="contain"
        />
      )}
      <Text style={[styles.caption, compact && styles.compactCaption, hideArrow && styles.labelCaption]}>
        {caption}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 88,
    minHeight: 72,
    flex: 1,
    backgroundColor: colors.manualPadButtonBg,
    borderWidth: 1,
    borderColor: colors.manualPadBorder,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 6,
    gap: 4,
  },
  labelButton: {
    minHeight: 36,
    minWidth: 72,
    flex: 0,
    backgroundColor: colors.manualActionBg,
    borderColor: colors.border,
  },
  compactButton: {
    minWidth: 0,
    minHeight: 44,
    flex: 1,
    paddingVertical: 2,
    paddingHorizontal: 1,
    gap: 2,
  },
  pressed: {
    backgroundColor: colors.manualPadButtonPressed,
    borderColor: colors.vexiTeal,
  },
  arrow: {
    width: 34,
    height: 34,
  },
  compactArrow: {
    width: 18,
    height: 18,
  },
  caption: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.manualPadCaption,
    textAlign: 'center',
    lineHeight: 13,
  },
  compactCaption: {
    fontSize: 8,
    lineHeight: 10,
  },
  labelCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.text,
  },
});
