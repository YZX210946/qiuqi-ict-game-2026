import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';
import type { GameGlyph } from '../games/types';

interface GlyphProps {
  name: GameGlyph;
  size?: number;
  tint?: string;
}

/** 用纯几何图形绘制小游戏图标，避免额外的图标字体依赖。 */
export function Glyph({ name, size = 54, tint = 'rgba(255, 255, 255, 0.55)' }: GlyphProps) {
  if (name === 'color') {
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
        <View
          style={{
            position: 'absolute',
            left: size * 0.2,
            top: size * 0.2,
            width: size * 0.38,
            height: size * 0.38,
            borderRadius: size * 0.19,
            backgroundColor: colors.coral,
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: size * 0.43,
            top: size * 0.41,
            width: size * 0.38,
            height: size * 0.38,
            borderRadius: size * 0.19,
            backgroundColor: colors.sky,
          }}
        />
      </View>
    );
  }

  if (name === 'schulte') {
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
        <View
          style={{
            position: 'absolute',
            width: size * 0.58,
            height: size * 0.58,
            borderRadius: size * 0.29,
            borderWidth: 1.4,
            borderColor: 'rgba(143, 174, 198, 0.55)',
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.32,
            height: size * 0.32,
            borderRadius: size * 0.16,
            borderWidth: 1.3,
            borderColor: 'rgba(143, 174, 198, 0.8)',
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.1,
            height: size * 0.1,
            borderRadius: size * 0.05,
            backgroundColor: colors.sun,
          }}
        />
      </View>
    );
  }

  if (name === 'ball') {
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
        <View
          style={{
            position: 'absolute',
            width: size * 0.22,
            height: size * 0.22,
            borderRadius: size * 0.11,
            backgroundColor: '#8FAEC6',
            left: size * 0.16,
            top: size * 0.18,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.18,
            height: size * 0.18,
            borderRadius: size * 0.09,
            backgroundColor: '#7D9B87',
            right: size * 0.16,
            top: size * 0.28,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.17,
            height: size * 0.17,
            borderRadius: size * 0.085,
            backgroundColor: '#E7C369',
            left: size * 0.28,
            bottom: size * 0.18,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.26,
            height: size * 0.26,
            borderRadius: size * 0.13,
            backgroundColor: colors.coral,
            right: size * 0.25,
            bottom: size * 0.16,
            borderWidth: 2,
            borderColor: '#FFFDF9',
          }}
        />
      </View>
    );
  }

  if (name === 'value') {
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
        <Text
          style={{
            position: 'absolute',
            left: size * 0.18,
            top: size * 0.08,
            fontSize: size * 0.44,
            lineHeight: size * 0.52,
            fontWeight: '700',
            color: '#3F704F',
          }}
        >
          +
        </Text>
        <Text
          style={{
            position: 'absolute',
            right: size * 0.16,
            bottom: size * 0.06,
            fontSize: size * 0.44,
            lineHeight: size * 0.52,
            fontWeight: '700',
            color: '#B8432F',
          }}
        >
          −
        </Text>
        <View
          style={{
            position: 'absolute',
            width: size * 0.12,
            height: size * 0.12,
            borderRadius: size * 0.06,
            backgroundColor: '#C9A45B',
            right: size * 0.25,
            top: size * 0.23,
          }}
        />
      </View>
    );
  }

  if (name === 'key') {
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
        <View
          style={{
            position: 'absolute',
            width: size * 0.3,
            height: size * 0.3,
            borderRadius: size * 0.15,
            borderWidth: Math.max(3, size * 0.07),
            borderColor: '#C9A45B',
            left: size * 0.18,
            top: size * 0.35,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.37,
            height: Math.max(4, size * 0.07),
            borderRadius: 2,
            backgroundColor: '#C9A45B',
            left: size * 0.44,
            top: size * 0.46,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: Math.max(4, size * 0.07),
            height: size * 0.14,
            borderRadius: 2,
            backgroundColor: '#C9A45B',
            left: size * 0.66,
            top: size * 0.43,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: Math.max(3, size * 0.055),
            height: size * 0.11,
            borderRadius: 2,
            backgroundColor: '#C9A45B',
            left: size * 0.75,
            top: size * 0.43,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.2,
            height: size * 0.2,
            borderRadius: size * 0.1,
            backgroundColor: '#E08A72',
            right: size * 0.12,
            top: size * 0.12,
          }}
        />
      </View>
    );
  }

  if (name === 'mole') {
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
        <View
          style={{
            position: 'absolute',
            width: size * 0.26,
            height: size * 0.26,
            borderRadius: size * 0.13,
            backgroundColor: '#9C7252',
            left: size * 0.14,
            top: size * 0.18,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.26,
            height: size * 0.26,
            borderRadius: size * 0.13,
            backgroundColor: '#9C7252',
            right: size * 0.14,
            top: size * 0.18,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.64,
            height: size * 0.58,
            borderRadius: size * 0.3,
            backgroundColor: '#B0835D',
            left: size * 0.18,
            top: size * 0.26,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.08,
            height: size * 0.08,
            borderRadius: size * 0.04,
            backgroundColor: '#3A2A1E',
            left: size * 0.34,
            top: size * 0.44,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.08,
            height: size * 0.08,
            borderRadius: size * 0.04,
            backgroundColor: '#3A2A1E',
            right: size * 0.34,
            top: size * 0.44,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.2,
            height: size * 0.12,
            borderRadius: size * 0.06,
            backgroundColor: '#E9D4B9',
            left: size * 0.4,
            top: size * 0.57,
          }}
        />
      </View>
    );
  }

  if (name === 'nonogram') {
    const mini = size * 0.15;
    const gap = size * 0.035;
    const start = (size - mini * 4 - gap * 3) / 2;
    const pattern = [0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 0];
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
        {pattern.map((filled, index) => (
          <View
            key={index}
            style={{
              position: 'absolute',
              left: start + (index % 4) * (mini + gap),
              top: start + Math.floor(index / 4) * (mini + gap),
              width: mini,
              height: mini,
              borderRadius: 2,
              backgroundColor: filled ? colors.inkSoft : 'transparent',
              borderWidth: filled ? 0 : 1,
              borderColor: 'rgba(45, 42, 37, 0.14)',
            }}
          />
        ))}
      </View>
    );
  }

  if (name === 'sudoku') {
    const mini = size * 0.19;
    const miniGap = size * 0.045;
    const start = (size - mini * 3 - miniGap * 2) / 2;
    const fills = [0.28, 0.1, 0.1, 0.1, 0.55, 0.1, 0.1, 0.1, 0.22];
    return (
      <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
        {fills.map((opacity, index) => (
          <View
            key={index}
            style={{
              position: 'absolute',
              left: start + (index % 3) * (mini + miniGap),
              top: start + Math.floor(index / 3) * (mini + miniGap),
              width: mini,
              height: mini,
              borderRadius: size * 0.05,
              backgroundColor: `rgba(217, 164, 65, ${opacity})`,
              borderWidth: 1,
              borderColor: 'rgba(45, 42, 37, 0.1)',
            }}
          />
        ))}
      </View>
    );
  }

  const cell = size * 0.3;
  const gap = size * 0.08;
  const start = (size - cell * 2 - gap) / 2;
  const cells = [
    { left: start, top: start, color: colors.sage },
    { left: start + cell + gap, top: start, color: '#A9BFAF' },
    { left: start, top: start + cell + gap, color: '#A9BFAF' },
  ];
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: size * 0.34, backgroundColor: tint }]}>
      {cells.map((item, index) => (
        <View
          key={index}
          style={{
            position: 'absolute',
            left: item.left,
            top: item.top,
            width: cell,
            height: cell,
            borderRadius: size * 0.1,
            backgroundColor: item.color,
          }}
        />
      ))}
      <View
        style={{
          position: 'absolute',
          left: start + cell + gap,
          top: start + cell + gap,
          width: cell,
          height: cell,
          borderRadius: size * 0.1,
          borderWidth: 1.5,
          borderColor: 'rgba(125, 155, 135, 0.5)',
          borderStyle: 'dashed',
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
