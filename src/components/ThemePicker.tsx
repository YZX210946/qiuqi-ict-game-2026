import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { GameThemeId } from '../games/gameThemes';
import { GAME_THEMES } from '../games/gameThemes';
import { colors } from '../theme';

interface ThemePickerProps {
  value: GameThemeId;
  onChange: (themeId: GameThemeId) => void;
}

/** 共用的配色选择器，数独 / 数织 / 华容道使用同一套视觉。 */
export function ThemePicker({ value, onChange }: ThemePickerProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>配色</Text>
      <View style={styles.options}>
        {GAME_THEMES.map((option) => {
          const active = option.id === value;
          return (
            <Pressable
              key={option.id}
              onPress={() => onChange(option.id)}
              accessibilityRole="button"
              accessibilityLabel={`配色 ${option.label}`}
              accessibilityState={{ selected: active }}
              hitSlop={4}
              style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
            >
              <View
                style={[
                  styles.swatch,
                  {
                    backgroundColor: option.board,
                    borderColor: active ? colors.ink : option.line,
                    borderWidth: active ? 2 : 1,
                  },
                ]}
              >
                <View
                  style={[
                    styles.swatchTile,
                    { backgroundColor: option.tile, borderColor: option.line },
                  ]}
                >
                  <Text style={[styles.swatchText, { color: option.text }]}>1</Text>
                </View>
              </View>
              <Text
                style={[styles.optionLabel, active && styles.optionLabelActive]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  rowLabel: {
    fontSize: 10,
    letterSpacing: 1.2,
    color: colors.inkMuted,
  },
  options: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  option: {
    width: 43,
    alignItems: 'center',
  },
  optionPressed: {
    opacity: 0.65,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchTile: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchText: {
    fontSize: 9,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  optionLabel: {
    marginTop: 3,
    fontSize: 9.5,
    letterSpacing: 0.3,
    color: colors.inkMuted,
  },
  optionLabelActive: {
    color: colors.ink,
    fontWeight: '600',
  },
});
