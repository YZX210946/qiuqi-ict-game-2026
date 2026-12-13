import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '../components/ActionButton';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { useRouter } from '../navigation/Router';
import { colors, radii } from '../theme';

/**
 * 更多小游戏占位页。
 *
 * 新增小游戏的接口说明见 README「如何新增一个小游戏」：
 * 在 src/games 下新建目录并在 src/games/index.ts 注册即可，
 * 首页与路由会自动接住它。
 */
export function MoreScreen() {
  const router = useRouter();

  return (
    <Screen>
      <Header title="更多小游戏" onBack={router.goHome} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Text style={styles.title}>这里很快会长出{'\n'}新的小游戏。</Text>
        <Text style={styles.paragraph}>
          求其的小游戏接口已经准备好。以后想到的玩法，都可以安静地放进这个页面。
        </Text>

        <View style={styles.slotList}>
          <View style={styles.slot}>
            <Text style={styles.slotPlus}>＋</Text>
            <Text style={styles.slotLabel}>待定</Text>
          </View>
          <View style={styles.slot}>
            <Text style={styles.slotPlus}>＋</Text>
            <Text style={styles.slotLabel}>待定</Text>
          </View>
        </View>

        <View style={styles.note}>
          <Text style={styles.noteTitle}>已有的玩法</Text>
          <Text style={styles.noteLine}>颜色反应 · 看字选色，按对进入下一关</Text>
          <Text style={styles.noteLine}>华容道拼图 · 4 × 4 滑动拼图</Text>
        </View>

        <View style={styles.action}>
          <ActionButton label="回到首页" onPress={router.goHome} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 32,
  },
  title: {
    fontSize: 26,
    lineHeight: 38,
    fontWeight: '500',
    letterSpacing: 0.5,
    color: colors.ink,
  },
  paragraph: {
    marginTop: 14,
    fontSize: 13,
    lineHeight: 21,
    letterSpacing: 0.3,
    color: colors.inkSoft,
  },
  slotList: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 34,
  },
  slot: {
    flex: 1,
    aspectRatio: 1.1,
    borderRadius: radii.lg,
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderColor: 'rgba(45, 42, 37, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotPlus: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '300',
    color: 'rgba(45, 42, 37, 0.25)',
  },
  slotLabel: {
    marginTop: 8,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
  note: {
    marginTop: 30,
    padding: 20,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  noteTitle: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.inkMuted,
    marginBottom: 12,
  },
  noteLine: {
    fontSize: 12.5,
    lineHeight: 22,
    color: colors.inkSoft,
  },
  action: {
    marginTop: 36,
    alignItems: 'center',
  },
});
