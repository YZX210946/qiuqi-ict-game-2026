import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radii } from '../theme';

interface AbandonHeaderButtonProps {
  onPress: () => void;
  label?: string;
}

/** 游戏开始作答后才出现的放弃按钮，固定放在标题栏右侧。 */
export function AbandonHeaderButton({
  onPress,
  label = '放弃',
}: AbandonHeaderButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="放弃本局"
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.buttonPressed,
      ]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 64,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.coral,
  },
  buttonPressed: {
    opacity: 0.72,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#FFFFFF',
  },
});
