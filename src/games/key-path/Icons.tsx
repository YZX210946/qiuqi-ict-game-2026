import { StyleSheet, View } from 'react-native';

interface IconProps {
  size: number;
}

/** 简约钥匙：圆环头、直杆和两个齿。 */
export function KeyIcon({ size }: IconProps) {
  const head = size * 0.46;
  const ringWidth = Math.max(5, size * 0.13);
  const shaftHeight = Math.max(5, size * 0.13);
  return (
    <View style={[styles.iconBox, { width: size, height: size * 0.72 }]} pointerEvents="none">
      <View
        style={[
          styles.keyHead,
          {
            width: head,
            height: head,
            borderRadius: head / 2,
            left: 0,
            top: size * 0.13,
            borderWidth: ringWidth,
          },
        ]}
      />
      <View
        style={[
          styles.keyShaft,
          {
            width: size * 0.48,
            height: shaftHeight,
            borderRadius: shaftHeight / 2,
            left: size * 0.42,
            top: size * 0.3,
          },
        ]}
      />
      <View
        style={[
          styles.keyTooth,
          {
            width: Math.max(4, size * 0.1),
            height: size * 0.18,
            borderRadius: 2,
            right: size * 0.1,
            top: size * 0.31,
          },
        ]}
      />
      <View
        style={[
          styles.keyTooth,
          {
            width: Math.max(3, size * 0.08),
            height: size * 0.13,
            borderRadius: 2,
            right: size * 0.25,
            top: size * 0.31,
          },
        ]}
      />
    </View>
  );
}

/** 简约炸弹：深色圆体、顶盖、引线和一点火花。 */
export function BombIcon({ size }: IconProps) {
  const body = size * 0.64;
  return (
    <View style={[styles.iconBox, { width: size, height: size }]} pointerEvents="none">
      <View
        style={[
          styles.fuse,
          {
            width: Math.max(2.5, size * 0.05),
            height: size * 0.24,
            borderRadius: 3,
            left: size * 0.52,
            top: size * 0.02,
            transform: [{ rotate: '24deg' }],
          },
        ]}
      />
      <View
        style={[
          styles.spark,
          {
            width: size * 0.13,
            height: size * 0.13,
            borderRadius: size * 0.065,
            left: size * 0.64,
            top: 0,
          },
        ]}
      />
      <View
        style={[
          styles.cap,
          {
            width: size * 0.18,
            height: size * 0.09,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
            left: size * 0.41,
            top: size * 0.22,
          },
        ]}
      />
      <View
        style={[
          styles.body,
          {
            width: body,
            height: body,
            borderRadius: body / 2,
            left: (size - body) / 2,
            top: size * 0.3,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  iconBox: {
    position: 'relative',
  },
  keyHead: {
    position: 'absolute',
    borderColor: '#D6A53F',
    backgroundColor: 'transparent',
  },
  keyShaft: {
    position: 'absolute',
    backgroundColor: '#E5B84C',
  },
  keyTooth: {
    position: 'absolute',
    backgroundColor: '#E5B84C',
  },
  fuse: {
    position: 'absolute',
    backgroundColor: '#A97D5B',
  },
  spark: {
    position: 'absolute',
    backgroundColor: '#F0C65C',
  },
  cap: {
    position: 'absolute',
    backgroundColor: '#3B342C',
  },
  body: {
    position: 'absolute',
    backgroundColor: '#3B342C',
  },
});
