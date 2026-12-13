import type { ComponentType } from 'react';

/** 每个小游戏页面都会收到的统一 props，接入新游戏时不必关心路由实现。 */
export interface GameScreenProps {
  onExit: () => void;
  /** 随机关卡模式：游戏应随机生成规格，并在结束后回报结果。 */
  campaign?: boolean;
  onResult?: (passed: boolean) => void;
}

export type GameGlyph = 'color' | 'puzzle' | 'schulte' | 'sudoku' | 'nonogram' | 'ball' | 'key' | 'value' | 'mole';

/** 小游戏的注册信息：新增游戏时，在 games/index.ts 里追加一条即可。 */
export interface GameMeta {
  /** 全局唯一 id，用于路由。 */
  id: string;
  title: string;
  /** 首页卡片上的一句话介绍。 */
  tagline: string;
  /** 首页卡片右上角的小标签，例如「反应」「专注」。 */
  category: string;
  /** 卡片底色。 */
  tint: string;
  /** 图标与点缀色。 */
  accent: string;
  glyph: GameGlyph;
  Screen: ComponentType<GameScreenProps>;
}
