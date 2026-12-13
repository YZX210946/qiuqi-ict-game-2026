import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Header } from '../components/Header';
import { LogoMark } from '../components/LogoMark';
import { Screen } from '../components/Screen';
import { ThemePicker } from '../components/ThemePicker';
import {
  loadGameThemeId,
  saveGameThemeId,
} from '../lib/recordStore';
import {
  DEFAULT_AI_CONFIG,
  type AiConfig,
} from '../lib/ai/types';
import {
  isAiConfigured,
  loadAiConfig,
  loadRoundCommentEnabled,
  normalizeAiConfig,
  saveAiConfig,
  saveRoundCommentEnabled,
} from '../lib/ai/config';
import { chatCompletion } from '../lib/ai/client';
import { clearCachedReport } from '../lib/ai/reportCache';
import {
  disableCohortSharing,
  enableCohortSharing,
  loadCohortSettings,
} from '../lib/cohort/config';
import { deleteMySharedData, syncCohortNow } from '../lib/cohort/sync';
import { clearRounds, loadRounds } from '../lib/telemetry';
import { useSound } from '../lib/sound';
import { useRouter } from '../navigation/Router';
import { colors, radii } from '../theme';
import {
  normalizeGameThemeId,
  type GameThemeId,
} from '../games/gameThemes';

export function SettingsScreen() {
  const router = useRouter();
  const { enabled, toggleSound } = useSound();
  const [themeId, setThemeId] = useState<GameThemeId>('ivory');
  const [aiDraft, setAiDraft] = useState<AiConfig>({ ...DEFAULT_AI_CONFIG });
  const [commentEnabled, setCommentEnabled] = useState(true);
  const [aiBusy, setAiBusy] = useState<'saving' | 'testing' | null>(null);
  const [aiMessage, setAiMessage] = useState<string | null>(null);
  const [aiError, setAiError] = useState(false);
  const [roundCount, setRoundCount] = useState(0);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [cohortEnabled, setCohortEnabled] = useState(false);
  const [cohortBusy, setCohortBusy] = useState(false);
  const [cohortMessage, setCohortMessage] = useState<string | null>(null);
  const [cohortError, setCohortError] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      loadGameThemeId(),
      loadAiConfig(),
      loadRoundCommentEnabled(),
      loadRounds(),
      loadCohortSettings(),
    ]).then(([themeValue, aiConfig, comment, rounds, cohort]) => {
      if (!active) return;
      if (themeValue) setThemeId(normalizeGameThemeId(themeValue));
      setAiDraft(aiConfig);
      setCommentEnabled(comment);
      setRoundCount(rounds.length);
      setCohortEnabled(cohort.enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  const selectTheme = useCallback((next: GameThemeId) => {
    setThemeId(next);
    void saveGameThemeId(next);
  }, []);

  const saveAi = useCallback(async () => {
    const next = normalizeAiConfig(aiDraft);
    setAiBusy('saving');
    setAiError(false);
    setAiMessage(null);
    setAiDraft(next);
    await saveAiConfig(next);
    setAiBusy(null);
    setAiMessage('已保存到本机。');
  }, [aiDraft]);

  const testAi = useCallback(async () => {
    const next = normalizeAiConfig(aiDraft);
    setAiDraft(next);
    await saveAiConfig(next);
    setAiBusy('testing');
    setAiError(false);
    setAiMessage(null);
    try {
      const reply = await chatCompletion(
        next,
        [{ role: 'user', content: '只回复两个字：可用' }],
        { maxTokens: 16, timeoutMs: 20_000 },
      );
      setAiMessage(`连接成功，模型回复：${reply.slice(0, 24)}`);
    } catch (cause) {
      setAiError(true);
      setAiMessage(cause instanceof Error ? cause.message : '连接失败，请检查配置。');
    } finally {
      setAiBusy(null);
    }
  }, [aiDraft]);

  const toggleRoundComment = useCallback(async () => {
    const next = !commentEnabled;
    setCommentEnabled(next);
    await saveRoundCommentEnabled(next);
  }, [commentEnabled]);

  const toggleCohort = useCallback(async () => {
    if (cohortBusy) return;
    setCohortBusy(true);
    setCohortError(false);
    setCohortMessage(null);

    if (!cohortEnabled) {
      const next = await enableCohortSharing();
      setCohortEnabled(next.enabled);
      const result = await syncCohortNow();
      if (result.status === 'unavailable') {
        setCohortError(true);
        setCohortMessage(result.message);
        await disableCohortSharing();
        setCohortEnabled(false);
      } else if (result.status === 'ok') {
        setCohortMessage('已参与，匿名汇总已同步。');
      } else if (result.status === 'empty') {
        setCohortMessage('已参与，玩一局后会自动同步。');
      }
    } else {
      const deleted = await deleteMySharedData();
      await disableCohortSharing();
      setCohortEnabled(false);
      setCohortError(!deleted);
      setCohortMessage(
        deleted
          ? '已退出，并删除服务端的匿名数据。'
          : '已退出；服务端删除失败，请联网后再试一次。',
      );
    }

    setCohortBusy(false);
  }, [cohortBusy, cohortEnabled]);

  const clearData = useCallback(async () => {
    if (!clearConfirm) {
      setClearConfirm(true);
      return;
    }
    const wasSharing = cohortEnabled;
    let deleted = true;
    if (wasSharing) {
      deleted = await deleteMySharedData();
      await disableCohortSharing();
      setCohortEnabled(false);
    }
    await clearRounds();
    await clearCachedReport();
    setRoundCount(0);
    setClearConfirm(false);
    setAiError(false);
    setAiMessage(
      wasSharing
        ? deleted
          ? '已清空本机记录，并删除服务端匿名数据、退出群体分析。'
          : '已清空本机记录并退出；服务端删除失败，请联网后再试一次。'
        : '已清空本机游戏记录。',
    );
  }, [clearConfirm, cohortEnabled]);

  const aiReady = isAiConfigured(normalizeAiConfig(aiDraft));

  return (
    <Screen>
      <Header title="设置" onBack={router.goHome} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
        keyboardShouldPersistTaps="handled"
      >
        <LogoMark size={52} />
        <Text style={styles.name}>求其</Text>
        <Text style={styles.version}>v1.0.0</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>小游戏</Text>
          <Text style={styles.itemTitle}>颜色反应</Text>
          <Text style={styles.itemText}>
            每关随机出现 2–6 个颜色按钮；上方文字描述一种颜色，文字本身用另一种颜色显示，且这种颜色一定能在下方按钮中找到。题目没有上限，每题限时 2 秒；点错或超时未作答时本轮结束，并记录本轮连续答对题数。
          </Text>
          <Text style={styles.itemTitle}>华容道拼图</Text>
          <Text style={styles.itemText}>
            3 × 3 到 5 × 5 的滑动拼图，分数字模式与图片模式；图片模式可从相册选择自己的照片，并查看完整图片或显示数字辅助。
          </Text>
          <Text style={styles.itemTitle}>舒尔特</Text>
          <Text style={styles.itemText}>
            数字数量可选 25、36、49、64，并可切换方格、圆形、星形、螺旋；按从 1 到最后的顺序点击，记录最快用时。数字偏小时可以双指缩放页面放大。
          </Text>
          <Text style={styles.itemTitle}>数独</Text>
          <Text style={styles.itemText}>
            盘面大小可以在 4 × 4 到 8 × 8 之间选择，只考虑行和列：每行每列填 1 到 N 各一次，不需要考虑宫格。题目数字为深色，玩家填入的数字为紫色，再点已填数字即可取消。
          </Text>
          <Text style={styles.itemTitle}>数织</Text>
          <Text style={styles.itemText}>
            宽和高都可以在 6–10 格之间按住滑杆左右拖动调整；用叉标识、色块填充。从空白格开始拖动会整笔添加当前标记；从已有同类标记开始拖动会整笔清除；拖动遇到另一类标记不会覆盖。单击没有先后关系，空白添加、同种再点清除、异类可以直接覆盖。填写时不用红绿提示对错，点「提交答案」后才校验；错误时冲突行列标红，最多 3 次提交机会。底部撤销可回退整笔操作，表格会居中显示。
          </Text>
          <Text style={styles.itemTitle}>打地鼠</Text>
          <Text style={styles.itemText}>
            九个洞，30 秒内点中弹出来的地鼠；停留时间会越来越短，需要反应足够快。
          </Text>
          <Text style={styles.itemTitle}>小球追踪</Text>
          <Text style={styles.itemText}>
            初始 10 颗小球里只有一颗颜色不同，记住它；开始后小球会持续移动并增加数量，途中颜色、大小和方向不断变化；同色小球不会重叠，小球会盖在大球上方，标着 A 的目标球永远在最上层。20 秒后点出最初的那颗 A。开始前可通过滚动列表选择最多 10–24 颗，结算会按数量显示不同评语。
          </Text>
          <Text style={styles.itemTitle}>寻钥之路</Text>
          <Text style={styles.itemText}>
            4×4 / 5×5 / 6×6 棋盘分别有 3 / 4 / 5 把简约钥匙，钥匙会分散放置；开始后有 5 秒记住钥匙和炸弹，随后钥匙消失，从起点连一条经过全部钥匙、避开炸弹并到达终点的路径。
          </Text>
          <Text style={styles.itemTitle}>得失之间</Text>
          <Text style={styles.itemText}>
            相同规格的棋盘里，4×4 / 5×5 每局现场随机生成起点、终点、运算符和数字；起点收益为 0，终点结算，中间每格带 +、−、× 或 ÷ 运算符和数字，路径依次对当前收益执行每格运算。收益达到最优收益的 75% 即通关，结算时仍会显示最优路径供对比。
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>偏好</Text>
          <Pressable
            onPress={toggleSound}
            accessibilityRole="switch"
            accessibilityLabel="声音"
            accessibilityState={{ checked: enabled }}
            style={({ pressed }) => [styles.settingRow, pressed && styles.settingPressed]}
          >
            <View style={styles.settingText}>
              <Text style={styles.settingTitle}>声音</Text>
              <Text style={styles.itemText}>轻触与完成时的柔和提示音</Text>
            </View>
            <View
              style={[
                styles.switchTrack,
                enabled && styles.switchTrackOn,
                { justifyContent: enabled ? 'flex-end' : 'flex-start' },
              ]}
            >
              <View style={styles.switchThumb} />
            </View>
          </Pressable>

          <View style={styles.settingDivider} />

          <Text style={styles.settingTitle}>颜色风格</Text>
          <Text style={styles.itemText}>华容道、数独、数织共用这套颜色风格。</Text>
          <ThemePicker value={themeId} onChange={selectTheme} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>AI 分析</Text>
          <Text style={styles.itemText}>
            填写任意 OpenAI 兼容服务，默认 DeepSeek。API Key 只保存在本机，不会写进代码，也不会随安装包发布。
          </Text>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>API 地址</Text>
            <TextInput
              value={aiDraft.baseUrl}
              onChangeText={(baseUrl) => setAiDraft((previous) => ({ ...previous, baseUrl }))}
              placeholder="https://api.deepseek.com/v1"
              placeholderTextColor={colors.inkMuted}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              style={styles.input}
              accessibilityLabel="AI API 地址"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>模型</Text>
            <TextInput
              value={aiDraft.model}
              onChangeText={(model) => setAiDraft((previous) => ({ ...previous, model }))}
              placeholder="deepseek-chat"
              placeholderTextColor={colors.inkMuted}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              style={styles.input}
              accessibilityLabel="AI 模型名"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>API Key</Text>
            <TextInput
              value={aiDraft.apiKey}
              onChangeText={(apiKey) => setAiDraft((previous) => ({ ...previous, apiKey }))}
              placeholder="sk-..."
              placeholderTextColor={colors.inkMuted}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              secureTextEntry
              style={styles.input}
              accessibilityLabel="AI API Key"
            />
          </View>

          <View style={styles.buttonRow}>
            <Pressable
              onPress={() => {
                void saveAi();
              }}
              accessibilityRole="button"
              accessibilityLabel="保存 AI 配置"
              style={({ pressed }) => [
                styles.saveButton,
                (pressed || aiBusy === 'saving') && styles.settingPressed,
              ]}
            >
              <Text style={styles.saveButtonText}>
                {aiBusy === 'saving' ? '保存中…' : '保存'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                void testAi();
              }}
              accessibilityRole="button"
              accessibilityLabel="测试 AI 连接"
              style={({ pressed }) => [
                styles.testButton,
                (pressed || aiBusy === 'testing') && styles.settingPressed,
              ]}
            >
              <Text style={styles.testButtonText}>
                {aiBusy === 'testing' ? '测试中…' : '测试连接'}
              </Text>
            </Pressable>
          </View>

          {aiMessage ? (
            <Text style={[styles.aiMessage, aiError && styles.aiMessageError]}>
              {aiMessage}
            </Text>
          ) : null}

          <View style={styles.stateRow}>
            <View style={[styles.stateDot, aiReady && styles.stateDotOn]} />
            <Text style={styles.stateText}>
              {aiReady
                ? '已配置，可以使用 AI 报告与每局点评'
                : '未配置，报告会使用本地规则生成'}
            </Text>
          </View>

          <View style={styles.settingDivider} />

          <Pressable
            onPress={() => {
              void toggleRoundComment();
            }}
            accessibilityRole="switch"
            accessibilityLabel="每局 AI 点评"
            accessibilityState={{ checked: commentEnabled }}
            style={({ pressed }) => [styles.settingRow, pressed && styles.settingPressed]}
          >
            <View style={styles.settingText}>
              <Text style={styles.settingTitle}>每局 AI 点评</Text>
              <Text style={styles.itemText}>结算时先显示本地短评，再替换成 AI 点评</Text>
            </View>
            <View
              style={[
                styles.switchTrack,
                commentEnabled && styles.switchTrackOn,
                { justifyContent: commentEnabled ? 'flex-end' : 'flex-start' },
              ]}
            >
              <View style={styles.switchThumb} />
            </View>
          </Pressable>

          <View style={styles.settingDivider} />

          <Pressable
            onPress={() => {
              void toggleCohort();
            }}
            accessibilityRole="switch"
            accessibilityLabel="参与群体分析"
            accessibilityState={{ checked: cohortEnabled, disabled: cohortBusy }}
            style={({ pressed }) => [styles.settingRow, pressed && styles.settingPressed]}
          >
            <View style={styles.settingText}>
              <Text style={styles.settingTitle}>参与群体分析</Text>
              <Text style={styles.itemText}>
                匿名上传汇总与逐局记录，用于和其他玩家对比；其他玩家看不到你的明细，可随时退出
              </Text>
            </View>
            <View
              style={[
                styles.switchTrack,
                cohortEnabled && styles.switchTrackOn,
                { justifyContent: cohortEnabled ? 'flex-end' : 'flex-start' },
              ]}
            >
              <View style={styles.switchThumb} />
            </View>
          </Pressable>

          {cohortMessage ? (
            <Text style={[styles.aiMessage, cohortError && styles.aiMessageError]}>
              {cohortMessage}
            </Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>数据</Text>
          <Text style={styles.itemText}>
            已在本机记录 {roundCount} 局。AI 分析只读取这些局数与汇总指标，不会上传每一局的明细。
          </Text>
          <Pressable
            onPress={() => {
              void clearData();
            }}
            accessibilityRole="button"
            accessibilityLabel="清空本机游戏记录"
            style={({ pressed }) => [styles.dangerLink, pressed && styles.settingPressed]}
          >
            <Text style={styles.dangerText}>
              {clearConfirm ? '再点一次，确认清空' : '清空本机记录'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>慢一点，也没关系。</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 36,
  },
  name: {
    marginTop: 18,
    fontSize: 30,
    fontWeight: '600',
    letterSpacing: 5,
    color: colors.ink,
  },
  version: {
    marginTop: 8,
    fontSize: 10.5,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
  card: {
    marginTop: 22,
    padding: 20,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardTitle: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.inkMuted,
    marginBottom: 14,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
    marginTop: 12,
  },
  itemText: {
    marginTop: 5,
    fontSize: 12.5,
    lineHeight: 20,
    color: colors.inkSoft,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingDivider: {
    marginTop: 18,
    marginBottom: 16,
    height: 1,
    backgroundColor: colors.line,
  },
  settingPressed: {
    opacity: 0.7,
  },
  settingText: {
    flex: 1,
    paddingRight: 16,
  },
  settingTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
  },
  switchTrack: {
    width: 46,
    height: 27,
    borderRadius: 14,
    padding: 2.5,
    backgroundColor: 'rgba(45, 42, 37, 0.12)',
  },
  switchTrackOn: {
    backgroundColor: colors.sage,
  },
  switchThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surface,
    shadowColor: '#5A4A3A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 2,
  },
  field: {
    marginTop: 12,
  },
  fieldLabel: {
    fontSize: 11,
    letterSpacing: 1,
    color: colors.inkMuted,
    marginBottom: 6,
  },
  input: {
    height: 42,
    paddingHorizontal: 13,
    borderRadius: radii.sm,
    backgroundColor: colors.bgSoft,
    borderWidth: 1,
    borderColor: colors.line,
    fontSize: 13,
    color: colors.ink,
  },
  buttonRow: {
    marginTop: 16,
    flexDirection: 'row',
    gap: 10,
  },
  saveButton: {
    flex: 1,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    fontSize: 12.5,
    fontWeight: '500',
    letterSpacing: 0.6,
    color: colors.bg,
  },
  testButton: {
    flex: 1,
    height: 40,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testButtonText: {
    fontSize: 12.5,
    fontWeight: '500',
    letterSpacing: 0.6,
    color: colors.ink,
  },
  aiMessage: {
    marginTop: 10,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.sage,
  },
  aiMessageError: {
    color: '#A25B48',
  },
  stateRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  stateDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
    backgroundColor: colors.inkMuted,
  },
  stateDotOn: {
    backgroundColor: colors.sage,
  },
  stateText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: colors.inkSoft,
  },
  dangerLink: {
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  dangerText: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.3,
    color: '#A25B48',
  },
  footer: {
    marginTop: 36,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
});
