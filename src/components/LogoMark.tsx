import { StyleSheet, View } from 'react-native';

import { colors } from '../theme';

interface LogoMarkProps {
  size?: number;
}

/** 品牌标记：一枚珊瑚色圆与一枚鼠尾草色圆环相互交叠。 */
export function LogoMark({ size = 24 }: LogoMarkProps) {
  const circle = size * 0.64;
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={[
          styles.circle,
          {
            width: circle,
            height: circle,
            borderRadius: circle / 2,
            backgroundColor: colors.coral,
            left: size * 0.02,
            top: size * 0.18,
          },
        ]}
      />
      <View
        style={[
          styles.ring,
          {
            width: circle,
            height: circle,
            borderRadius: circle / 2,
            borderColor: colors.sage,
            borderWidth: Math.max(1.5, size * 0.08),
            left: size * 0.36,
            top: size * 0.18,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    position: 'absolute',
  },
  ring: {
    position: 'absolute',
    backgroundColor: 'transparent',
  },
});
