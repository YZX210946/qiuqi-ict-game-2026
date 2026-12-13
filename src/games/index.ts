import type { ComponentType } from 'react';

import { ColorMatchGame } from './color-match/ColorMatchGame';
import { AttentionBallGame } from './attention-ball/AttentionBallGame';
import { KeyPathGame } from './key-path/KeyPathGame';
import { ValuePathGame } from './value-path/ValuePathGame';
import { NonogramGame } from './nonogram/NonogramGame';
import { SchulteGame } from './schulte/SchulteGame';
import { SlidingPuzzleGame } from './sliding-puzzle/SlidingPuzzleGame';
import { SudokuGame } from './sudoku/SudokuGame';
import { WhackAMoleGame } from './whack-a-mole/WhackAMoleGame';
import { GAME_CATALOG } from './catalog';
import type { GameMeta, GameScreenProps } from './types';

/**
 * 玩法页面组件映射。
 * 新增玩法时，在 catalog.ts 追加一条资料，再在这里补上页面组件即可。
 */
const SCREENS: Record<string, ComponentType<GameScreenProps>> = {
  'color-match': ColorMatchGame,
  'sliding-puzzle': SlidingPuzzleGame,
  schulte: SchulteGame,
  sudoku: SudokuGame,
  nonogram: NonogramGame,
  'whack-a-mole': WhackAMoleGame,
  'attention-ball': AttentionBallGame,
  'key-path': KeyPathGame,
  'value-path': ValuePathGame,
};

/** 小游戏总注册表：首页列表、路由、返回逻辑都从这里读取。 */
export const GAMES: GameMeta[] = GAME_CATALOG.map((entry) => ({
  ...entry,
  Screen: SCREENS[entry.id],
}));

export function getGame(id: string): GameMeta | undefined {
  return GAMES.find((game) => game.id === id);
}
