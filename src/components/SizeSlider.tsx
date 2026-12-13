import { useRef, useState } from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { colors, radii } from '../theme';

interface SizeSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

const THUMB = 20;

/** 无按钮、按住左右拖动即可改变数值的离散滑杆。 */
export function SizeSlider({
  label,
  value,
  min,
  max,
  onChange,
  disabled = false,
}: SizeSliderProps) {
  const [trackWidth, setTrackWidth] = useState(0);
  const widthRef = useRef(0);
  const disabledRef = useRef(disabled);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  disabledRef.current = disabled;
  valueRef.current = value;
  onChangeRef.current = onChange;

  const updateFromX = (x: number) => {
    if (disabledRef.current || widthRef.current <= THUMB) return;
    const usable = widthRef.current - THUMB;
    const ratio = Math.max(0, Math.min(1, (x - THUMB / 2) / usable));
    const next = Math.round(min + ratio * (max - min));
    if (next === valueRef.current) return;
    valueRef.current = next;
    onChangeRef.current(next);
  };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabledRef.current,
      onMoveShouldSetPanResponder: () => !disabledRef.current,
      onPanResponderGrant: (event) => {
        updateFromX(event.nativeEvent.locationX);
      },
      onPanResponderMove: (event) => {
        updateFromX(event.nativeEvent.locationX);
      },
    }),
  ).current;

  const usable = Math.max(0, trackWidth - THUMB);
  const ratio = max > min ? (value - min) / (max - min) : 0;
  const activeWidth = ratio * usable;
  const options = Array.from({ length: max - min + 1 }, (_, index) => min + index);

  return (
    <View style={styles.row}>
      <Text style={[styles.label, disabled && styles.disabled]}>{label}</Text>
      <View style={styles.valueBox}>
        <Text style={[styles.value, disabled && styles.disabled]}>{value}</Text>
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${label}，当前 ${value}，左右滑动调整`}
        accessibilityValue={{ min, max, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          if (disabled) return;
          const next =
            event.nativeEvent.actionName === 'increment'
              ? Math.min(max, value + 1)
              : Math.max(min, value - 1);
          if (next !== value) onChange(next);
        }}
        onLayout={(event: LayoutChangeEvent) => {
          const width = event.nativeEvent.layout.width;
          widthRef.current = width;
          setTrackWidth(width);
        }}
        {...responder.panHandlers}
        style={[styles.trackTouch, disabled && styles.disabled]}
      >
        <View style={styles.track}>
          <View style={[styles.activeTrack, { width: activeWidth }]} />
          {options.map((option) => {
            const optionRatio = max > min ? (option - min) / (max - min) : 0;
            return (
              <View
                key={option}
                style={[
                  styles.tick,
                  { left: optionRatio * usable + THUMB / 2 - 1 },
                ]}
              />
            );
          })}
          <View style={[styles.thumb, { left: activeWidth }]} />
        </View>
      </View>
      <Text style={[styles.range, disabled && styles.disabled]}>
        {min}–{max}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 34,
  },
  label: {
    width: 18,
    fontSize: 10,
    letterSpacing: 1,
    color: colors.inkMuted,
  },
  valueBox: {
    width: 26,
    alignItems: 'center',
  },
  value: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: colors.ink,
  },
  trackTouch: {
    flex: 1,
    height: 34,
    justifyContent: 'center',
  },
  track: {
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
  },
  activeTrack: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.coral,
  },
  tick: {
    position: 'absolute',
    top: -1,
    width: 2,
    height: 5,
    borderRadius: 1,
    backgroundColor: colors.line,
  },
  thumb: {
    position: 'absolute',
    top: -(THUMB - 3) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.coral,
  },
  range: {
    width: 30,
    textAlign: 'right',
    fontSize: 9,
    color: colors.inkMuted,
  },
  disabled: {
    opacity: 0.35,
  },
});
