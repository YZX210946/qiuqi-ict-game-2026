import { StyleSheet, Text, View } from 'react-native';

import type { TutorialDemo } from '../games/tutorials';
import { colors, radii } from '../theme';

const CELL = 22;
const MINI = 26;

function MiniCells({ filled }: { filled: number }) {
  return (
    <View style={styles.cells}>
      {Array.from({ length: 4 }, (_, index) => (
        <View
          key={index}
          style={[
            styles.cell,
            index < filled ? styles.cellFilled : styles.cellEmpty,
          ]}
        />
      ))}
    </View>
  );
}

function MiniTile({
  label,
  tone = 'plain',
}: {
  label: string;
  tone?: 'plain' | 'dark' | 'accent' | 'gold' | 'green' | 'purple';
}) {
  return (
    <View
      style={[
        styles.miniTile,
        tone === 'dark' && styles.miniTileDark,
        tone === 'accent' && styles.miniTileAccent,
        tone === 'gold' && styles.miniTileGold,
        tone === 'green' && styles.miniTileGreen,
        tone === 'purple' && styles.miniTilePurple,
      ]}
    >
      <Text
        style={[
          styles.miniTileText,
          (tone === 'dark' || tone === 'accent' || tone === 'green') &&
            styles.miniTileTextLight,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

function Caption({ children }: { children: string }) {
  return <Text style={styles.caption}>{children}</Text>;
}

export function TutorialDemoCard({ demo }: { demo: TutorialDemo }) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.demoLabel}>演示</Text>

      {demo === 'color-trap' ? (
        <View style={styles.colorDemo}>
          <Text style={[styles.bigWord, { color: '#5C8FE0' }]}>红</Text>
          <View style={styles.swatchRow}>
            <View style={[styles.swatch, styles.swatchRed, styles.swatchCorrect]}>
              <Text style={styles.swatchText}>红</Text>
            </View>
            <View style={[styles.swatch, styles.swatchBlue]}>
              <Text style={styles.swatchText}>蓝</Text>
            </View>
          </View>
          <Caption>文字写「红」但显示成蓝色，依然点红色</Caption>
        </View>
      ) : null}

      {demo === 'slide-move' ? (
        <View style={styles.slideDemo}>
          <View style={styles.grid3}>
            {[1, 2, 3, 4, 5, 6, 7, null, 8].map((value, index) => (
              <MiniTile
                key={index}
                label={value === null ? '' : String(value)}
                tone={value === 8 ? 'accent' : value === null ? 'plain' : 'dark'}
              />
            ))}
          </View>
          <Text style={styles.demoArrow}>→</Text>
          <View style={styles.grid3}>
            {[1, 2, 3, 4, 5, 6, 7, 8, null].map((value, index) => (
              <MiniTile
                key={index}
                label={value === null ? '' : String(value)}
                tone={value === null ? 'plain' : 'dark'}
              />
            ))}
          </View>
        </View>
      ) : null}

      {demo === 'schulte-order' ? (
        <View style={styles.orderDemo}>
          <View style={styles.grid3}>
            {[3, 1, 4, 2, 5, 7, 6, 8, 9].map((value) => (
              <MiniTile
                key={value}
                label={String(value)}
                tone={value === 1 ? 'dark' : value === 2 ? 'accent' : 'plain'}
              />
            ))}
          </View>
          <Caption>1 → 2 → 3……按顺序点到最后</Caption>
        </View>
      ) : null}

      {demo === 'sudoku-fill' ? (
        <View style={styles.sudokuDemo}>
          <View style={styles.grid4}>
            {[
              ['1', 'dark'],
              ['', 'plain'],
              ['3', 'dark'],
              ['', 'plain'],
              ['', 'plain'],
              ['3', 'dark'],
              ['', 'plain'],
              ['1', 'dark'],
              ['', 'plain'],
              ['1', 'dark'],
              ['2', 'purple'],
              ['', 'plain'],
              ['3', 'dark'],
              ['', 'plain'],
              ['', 'plain'],
              ['2', 'dark'],
            ].map(([label, tone], index) => (
              <MiniTile
                key={index}
                label={label}
                tone={tone as 'plain' | 'dark' | 'purple'}
              />
            ))}
          </View>
          <Caption>深色是题目，紫色是你填的；只看行与列</Caption>
        </View>
      ) : null}

      {demo === 'nonogram-clue' ? (
        <View style={styles.clueDemo}>
          <View style={styles.exampleRow}>
            <View style={[styles.clueChip, styles.clueChipPending]}>
              <Text style={styles.clueText}>3</Text>
            </View>
            <MiniCells filled={3} />
            <Text style={styles.exampleLabel}>连续 3 格</Text>
          </View>
          <View style={styles.exampleRow}>
            <View style={[styles.clueChip, styles.clueChipPending]}>
              <Text style={styles.clueText}>1 1</Text>
            </View>
            <View style={styles.cells}>
              <View style={[styles.cell, styles.cellFilled]} />
              <View style={[styles.cell, styles.cellEmpty]} />
              <View style={[styles.cell, styles.cellFilled]} />
              <View style={[styles.cell, styles.cellEmpty]} />
            </View>
            <Text style={styles.exampleLabel}>两段各 1 格</Text>
          </View>
        </View>
      ) : null}

      {demo === 'nonogram-tools' ? (
        <View style={styles.strokeDemo}>
          <View style={styles.strokeRow}>
            <View style={styles.miniCells}>
              <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
              <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
              <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
            </View>
            <Text style={styles.demoArrow}>→</Text>
            <View style={styles.miniCells}>
              <View style={[styles.strokeCell, styles.strokeCellFill]} />
              <View style={[styles.strokeCell, styles.strokeCellFill]} />
              <View style={[styles.strokeCell, styles.strokeCellFill]} />
            </View>
            <Text style={styles.strokeLabel}>空白起笔：整笔添加</Text>
          </View>
          <View style={styles.strokeRow}>
            <View style={styles.miniCells}>
              <View style={[styles.strokeCell, styles.strokeCellFill]} />
              <View style={[styles.strokeCell, styles.strokeCellFill]} />
              <View style={[styles.strokeCell, styles.strokeCellFill]} />
            </View>
            <Text style={styles.demoArrow}>→</Text>
            <View style={styles.miniCells}>
              <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
              <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
              <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
            </View>
            <Text style={styles.strokeLabel}>同类起笔：整笔清除</Text>
          </View>
          <Caption>拖动不覆盖异类；单击可直接覆盖异类</Caption>
        </View>
      ) : null}

      {demo === 'nonogram-feedback' ? (
        <View style={styles.feedbackDemo}>
          <View style={styles.exampleRow}>
            <View style={[styles.clueChip, styles.clueChipWrong]}>
              <Text style={styles.clueWrongText}>2</Text>
            </View>
            <View style={styles.cells}>
              {Array.from({ length: 4 }, (_, index) => (
                <View key={index} style={[styles.cell, styles.cellFilled]} />
              ))}
            </View>
            <Text style={[styles.statusText, styles.statusWrong]}>冲突</Text>
          </View>
          <View style={styles.exampleRow}>
            <View style={[styles.clueChip, styles.clueChipCorrect]}>
              <Text style={styles.clueCorrectText}>3</Text>
            </View>
            <View style={styles.cells}>
              <View style={[styles.cell, styles.cellFilled]} />
              <View style={[styles.cell, styles.cellFilled]} />
              <View style={[styles.cell, styles.cellFilled]} />
              <View style={[styles.cell, styles.cellEmpty]} />
            </View>
            <Text style={[styles.statusText, styles.statusCorrect]}>完成</Text>
          </View>
        </View>
      ) : null}

      {demo === 'nonogram-submit' ? (
        <View style={styles.submitDemo}>
          <View style={styles.exampleRow}>
            <View style={[styles.clueChip, styles.clueChipWrong]}>
              <Text style={styles.clueWrongText}>2</Text>
            </View>
            <Text style={styles.exampleLabel}>提交错误后，冲突行列变红</Text>
          </View>
          <View style={styles.submitDemoRow}>
            <View style={styles.submitDemoButton}>
              <Text style={styles.submitDemoButtonText}>提交答案</Text>
            </View>
            <Text style={styles.submitDemoCount}>剩余 2 次</Text>
          </View>
          <Caption>填写时不显示对错；提交后才校验，最多 3 次</Caption>
        </View>
      ) : null}

      {demo === 'nonogram-undo' ? (
        <View style={styles.undoDemo}>
          <View style={styles.miniCells}>
            <View style={[styles.strokeCell, styles.strokeCellFill]} />
            <View style={[styles.strokeCell, styles.strokeCellFill]} />
            <View style={[styles.strokeCell, styles.strokeCellFill]} />
          </View>
          <Text style={styles.demoArrow}>撤销 →</Text>
          <View style={styles.miniCells}>
            <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
            <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
            <View style={[styles.strokeCell, styles.strokeCellEmpty]} />
          </View>
          <Caption>一次拖动算一步，撤销会整笔恢复</Caption>
        </View>
      ) : null}

      {demo === 'schulte-zoom' ? (
        <View style={styles.zoomDemo}>
          <View style={styles.zoomStage}>
            <View style={styles.grid3}>
              {[4, 2, 8, 1, 6, 3, 7, 5, 9].map((value) => (
                <MiniTile
                  key={value}
                  label={String(value)}
                  tone={value === 6 ? 'accent' : 'plain'}
                />
              ))}
            </View>
            <View style={styles.zoomBadge}>
              <Text style={styles.zoomBadgeText}>双指放大</Text>
            </View>
          </View>
          <Caption>数字太小：双指张开放大，计时不会重置</Caption>
        </View>
      ) : null}

      {demo === 'mole-combo' ? (
        <View style={styles.moleDemo}>
          <View style={styles.holeGrid}>
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <View key={index} style={styles.hole}>
                {index === 1 || index === 4 ? (
                  <View style={styles.mole} />
                ) : null}
              </View>
            ))}
          </View>
          <View style={styles.comboChip}>
            <Text style={styles.comboText}>连击 ×3</Text>
          </View>
          <Caption>点中冒头地鼠得分，点空清零连击</Caption>
        </View>
      ) : null}

      {demo === 'ball-track' ? (
        <View style={styles.ballDemo}>
          <View style={styles.ballBox}>
            <View style={[styles.demoBall, styles.demoBallBlue, { left: 22, top: 20 }]} />
            <View style={[styles.demoBall, styles.demoBallGold, { left: 92, top: 16 }]} />
            <View style={[styles.demoBall, styles.demoBallTarget, { left: 60, top: 58 }]}>
              <Text style={styles.demoBallText}>A</Text>
            </View>
            <View style={[styles.demoBall, styles.demoBallBlue, { left: 122, top: 70 }]} />
            <View style={[styles.demoBall, styles.demoBallGreen, { left: 28, top: 80 }]} />
          </View>
          <View style={styles.ballCounts}>
            <Text style={styles.countChip}>10 → 14 → 18</Text>
            <Text style={styles.exampleLabel}>A 永远在最上层</Text>
          </View>
        </View>
      ) : null}

      {demo === 'key-route' ? (
        <View style={styles.keyDemo}>
          <View style={styles.grid4}>
            <MiniTile label="" tone="plain" />
            <MiniTile label="钥" tone="gold" />
            <MiniTile label="" tone="plain" />
            <MiniTile label="炸" tone="accent" />
            <MiniTile label="" tone="plain" />
            <MiniTile label="" tone="plain" />
            <MiniTile label="" tone="plain" />
            <MiniTile label="钥" tone="gold" />
            <MiniTile label="起" tone="green" />
            <MiniTile label="" tone="plain" />
            <MiniTile label="炸" tone="accent" />
            <MiniTile label="" tone="plain" />
            <MiniTile label="" tone="plain" />
            <MiniTile label="钥" tone="gold" />
            <MiniTile label="" tone="plain" />
            <MiniTile label="终" tone="dark" />
          </View>
          <Caption>先记住钥匙和炸弹，再连出安全路径</Caption>
        </View>
      ) : null}

      {demo === 'value-route' ? (
        <View style={styles.valueDemo}>
          <View style={styles.valueGrid}>
            <MiniTile label="+2" tone="gold" />
            <MiniTile label="×2" tone="gold" />
            <MiniTile label="−2" tone="plain" />
            <MiniTile label="÷2" tone="plain" />
            <MiniTile label="+4" tone="gold" />
            <MiniTile label="×2" tone="gold" />
            <MiniTile label="0" tone="green" />
            <MiniTile label="−3" tone="plain" />
            <MiniTile label="0" tone="dark" />
          </View>
          <Caption>每格带 + − × ÷；收益 ≥ 最优 × 75% 通关</Caption>
        </View>
      ) : null}

      {demo === 'spec-lock' ? (
        <View style={styles.lockDemo}>
          <View style={styles.lockTopRow}>
            <View style={styles.lockChips}>
              <Text style={styles.lockChipText}>3×3</Text>
              <Text style={styles.lockChipText}>4×4</Text>
              <Text style={styles.lockChipText}>5×5</Text>
            </View>
            <Text style={styles.lockMark}>锁</Text>
          </View>
          <View style={styles.lockAbandonRow}>
            <Text style={styles.lockCaption}>开始作答后右上角出现</Text>
            <View style={styles.lockAbandon}>
              <Text style={styles.lockAbandonText}>放弃</Text>
            </View>
          </View>
          <View style={styles.lockResultRow}>
            <Text style={styles.lockResultTextNext}>下一关</Text>
            <Text style={styles.lockResultTextEnd}>结束</Text>
          </View>
          <Caption>随机关卡放弃后只保留「下一关 / 结束」</Caption>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 14,
    borderRadius: radii.md,
    backgroundColor: 'rgba(45, 42, 37, 0.035)',
    paddingTop: 10,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  demoLabel: {
    fontSize: 8.5,
    letterSpacing: 2,
    color: colors.inkMuted,
  },
  caption: {
    marginTop: 9,
    textAlign: 'center',
    fontSize: 9.5,
    lineHeight: 14,
    letterSpacing: 0.3,
    color: colors.inkMuted,
  },
  colorDemo: {
    marginTop: 6,
    alignItems: 'center',
  },
  bigWord: {
    fontSize: 46,
    lineHeight: 52,
    fontWeight: '600',
  },
  swatchRow: {
    marginTop: 4,
    flexDirection: 'row',
    gap: 10,
  },
  swatch: {
    width: 54,
    height: 34,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchRed: {
    backgroundColor: '#E8725B',
  },
  swatchBlue: {
    backgroundColor: '#5C8FE0',
  },
  swatchCorrect: {
    borderWidth: 3,
    borderColor: colors.ink,
  },
  swatchText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  slideDemo: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  grid3: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: MINI * 3 + 4,
    gap: 2,
  },
  grid4: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: MINI * 4 + 6,
    gap: 2,
  },
  miniTile: {
    width: MINI,
    height: MINI,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(45, 42, 37, 0.18)',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniTileDark: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  miniTileAccent: {
    backgroundColor: '#E08A72',
    borderColor: '#E08A72',
  },
  miniTileGold: {
    backgroundColor: '#E8D6A8',
    borderColor: '#D6BE83',
  },
  miniTileGreen: {
    backgroundColor: '#5E8A6C',
    borderColor: '#5E8A6C',
  },
  miniTilePurple: {
    backgroundColor: 'rgba(112, 80, 142, 0.14)',
    borderColor: 'rgba(112, 80, 142, 0.35)',
  },
  miniTileText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.inkSoft,
    fontVariant: ['tabular-nums'],
  },
  miniTileTextLight: {
    color: '#FFFFFF',
  },
  demoArrow: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  orderDemo: {
    marginTop: 10,
    alignItems: 'center',
    gap: 6,
  },
  zoomDemo: {
    marginTop: 10,
    alignItems: 'center',
  },
  zoomStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 34,
  },
  zoomBadge: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.coralTint,
  },
  zoomBadgeText: {
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: colors.coral,
  },
  sudokuDemo: {
    marginTop: 10,
    alignItems: 'center',
  },
  clueDemo: {
    marginTop: 8,
    gap: 8,
  },
  feedbackDemo: {
    marginTop: 8,
    gap: 8,
  },
  exampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clueChip: {
    width: 28,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clueChipPending: {
    backgroundColor: colors.bgSoft,
  },
  clueChipCorrect: {
    backgroundColor: '#D8E9DD',
    borderWidth: 1,
    borderColor: '#B6D2BE',
  },
  clueChipWrong: {
    backgroundColor: '#F8D1C6',
    borderWidth: 1,
    borderColor: '#E9A18F',
  },
  clueText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.inkSoft,
    fontVariant: ['tabular-nums'],
  },
  clueCorrectText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3F704F',
    fontVariant: ['tabular-nums'],
  },
  clueWrongText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B8432F',
    fontVariant: ['tabular-nums'],
  },
  cells: {
    flexDirection: 'row',
    gap: 2,
  },
  cell: {
    width: CELL,
    height: CELL,
    borderWidth: 1,
    borderColor: 'rgba(45, 42, 37, 0.16)',
  },
  cellFilled: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  cellEmpty: {
    backgroundColor: colors.surface,
  },
  exampleLabel: {
    flex: 1,
    fontSize: 10,
    lineHeight: 14,
    color: colors.inkMuted,
  },
  statusText: {
    flex: 1,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  statusCorrect: {
    color: '#3F704F',
  },
  statusWrong: {
    color: '#B8432F',
  },
  strokeDemo: {
    marginTop: 8,
    gap: 7,
  },
  strokeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniCells: {
    flexDirection: 'row',
    gap: 2,
  },
  strokeCell: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: 'rgba(45, 42, 37, 0.16)',
  },
  strokeCellEmpty: {
    backgroundColor: colors.surface,
  },
  strokeCellFill: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  strokeLabel: {
    flex: 1,
    fontSize: 9,
    lineHeight: 13,
    color: colors.inkMuted,
  },
  undoDemo: {
    marginTop: 10,
    alignItems: 'center',
    gap: 6,
  },
  submitDemo: {
    marginTop: 8,
    gap: 8,
  },
  submitDemoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitDemoButton: {
    flex: 1,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDemoButtonText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#FFFFFF',
  },
  submitDemoCount: {
    fontSize: 9.5,
    color: colors.inkMuted,
  },
  moleDemo: {
    marginTop: 10,
    alignItems: 'center',
    gap: 8,
  },
  holeGrid: {
    width: 118,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  hole: {
    width: 34,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(45, 42, 37, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mole: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#C98A5B',
  },
  comboChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: '#F3D7B8',
  },
  comboText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#8A5B2D',
  },
  ballDemo: {
    marginTop: 8,
    alignItems: 'center',
  },
  ballBox: {
    width: 160,
    height: 108,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bgSoft,
  },
  demoBall: {
    position: 'absolute',
    borderRadius: 99,
  },
  demoBallBlue: {
    width: 26,
    height: 26,
    backgroundColor: '#8FB6D6',
  },
  demoBallGold: {
    width: 18,
    height: 18,
    backgroundColor: '#DCC08A',
  },
  demoBallGreen: {
    width: 30,
    height: 30,
    backgroundColor: '#9CBDA6',
  },
  demoBallTarget: {
    width: 32,
    height: 32,
    backgroundColor: '#E08A72',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9,
  },
  demoBallText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  ballCounts: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countChip: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.inkSoft,
    letterSpacing: 0.5,
  },
  keyDemo: {
    marginTop: 10,
    alignItems: 'center',
  },
  valueDemo: {
    marginTop: 10,
    alignItems: 'center',
  },
  valueGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: MINI * 3 + 4,
    gap: 2,
  },
  lockDemo: {
    marginTop: 8,
    gap: 8,
  },
  lockTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockChips: {
    flexDirection: 'row',
    gap: 5,
  },
  lockChipText: {
    fontSize: 9,
    color: colors.inkMuted,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 5,
    backgroundColor: colors.bgSoft,
    overflow: 'hidden',
  },
  lockMark: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.inkMuted,
  },
  lockAbandonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockCaption: {
    fontSize: 9,
    color: colors.inkMuted,
  },
  lockAbandon: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.coral,
  },
  lockAbandonText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  lockResultRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
  },
  lockResultTextNext: {
    fontSize: 9,
    fontWeight: '600',
    color: '#FFFFFF',
    backgroundColor: colors.ink,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  lockResultTextEnd: {
    fontSize: 9,
    fontWeight: '600',
    color: colors.inkSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
});
