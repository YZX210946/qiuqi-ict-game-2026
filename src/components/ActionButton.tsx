import { Pressable, StyleSheet, Text } from 'react-native';

import { tapFeedback } from '../lib/haptics';
import { colors, radii } from '../theme';

interface ActionButtonProps {
  label: string;
  onPress?: () => void;
  variant?: 'dark' | 'ghost';
  accessibilityLabel?: string;
}

export function ActionButton({
  label,
  onPress,
  variant = 'dark',
  accessibilityLabel,
}: ActionButtonProps) {
  const isDark = variant === 'dark';
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.button,
        isDark ? styles.dark : styles.ghost,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, isDark ? styles.labelDark : styles.labelGhost]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 46,
    paddingHorizontal: 24,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dark: {
    backgroundColor: colors.ink,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.6,
  },
  labelDark: {
    color: colors.bg,
  },
  labelGhost: {
    color: colors.ink,
  },
  pressed: {
    opacity: 0.7,
  },
});
