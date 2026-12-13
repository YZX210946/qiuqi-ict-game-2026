import { Pressable, StyleSheet, Text } from 'react-native';

import { tapFeedback } from '../lib/haptics';
import { colors, radii } from '../theme';

interface PillButtonProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

/** 小尺寸胶囊切换按钮，用于「预览」「数字」等工具开关。 */
export function PillButton({ label, active = false, onPress, accessibilityLabel }: PillButtonProps) {
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.pill,
        active && styles.pillActive,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 30,
    paddingHorizontal: 13,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  label: {
    fontSize: 11.5,
    letterSpacing: 0.4,
    color: colors.inkSoft,
  },
  labelActive: {
    color: colors.bg,
  },
  pressed: {
    opacity: 0.65,
  },
});
