import {
  DEFAULT_COLOR_RECORD,
  normalizeColorRecord,
  normalizePuzzleRecord,
  type ColorRecord,
  type PuzzleRecord,
} from './records';
import { readJson, writeJson } from './storage';

const COLOR_RECORD_KEY = 'qiuqi.record.color.v1';
const puzzleRecordKey = (patternId: string) => `qiuqi.record.puzzle.${patternId}.v1`;

export async function loadColorRecord(): Promise<ColorRecord> {
  const raw = await readJson<unknown>(COLOR_RECORD_KEY, DEFAULT_COLOR_RECORD);
  return normalizeColorRecord(raw);
}

export async function saveColorRecord(record: ColorRecord): Promise<void> {
  await writeJson(COLOR_RECORD_KEY, record);
}

export async function loadPuzzleRecord(patternId: string): Promise<PuzzleRecord | null> {
  const raw = await readJson<unknown>(puzzleRecordKey(patternId), null);
  return normalizePuzzleRecord(raw);
}

export async function savePuzzleRecord(
  patternId: string,
  record: PuzzleRecord,
): Promise<void> {
  await writeJson(puzzleRecordKey(patternId), record);
}

const PUZZLE_THEME_KEY = 'qiuqi.settings.puzzle-theme.v1';
const SUDOKU_THEME_KEY = 'qiuqi.settings.sudoku-theme.v1';
const NONOGRAM_THEME_KEY = 'qiuqi.settings.nonogram-theme.v1';
const GAME_THEME_KEY = 'qiuqi.settings.game-theme.v1';

/** 统一的外观配色，供华容道、数独、数织共同使用。 */
export async function loadGameThemeId(): Promise<string | null> {
  const current = await readJson<unknown>(GAME_THEME_KEY, null);
  if (typeof current === 'string') return current;
  // 兼容旧版本分开保存的配色：取第一次找到的值作为全局设置。
  for (const key of [PUZZLE_THEME_KEY, SUDOKU_THEME_KEY, NONOGRAM_THEME_KEY]) {
    const legacy = await readJson<unknown>(key, null);
    if (typeof legacy === 'string') {
      await writeJson(GAME_THEME_KEY, legacy);
      return legacy;
    }
  }
  return null;
}

export async function saveGameThemeId(themeId: string): Promise<void> {
  await writeJson(GAME_THEME_KEY, themeId);
}

export async function loadSoundPreference(): Promise<boolean> {
  return (await readJson<unknown>('qiuqi.settings.sound.v1', true)) !== false;
}

export async function saveSoundPreference(enabled: boolean): Promise<void> {
  await writeJson('qiuqi.settings.sound.v1', enabled);
}

const tutorialKey = (gameId: string) => `qiuqi.tutorial.${gameId}.v6`;

export async function loadTutorialSeen(gameId: string): Promise<boolean> {
  return (await readJson<unknown>(tutorialKey(gameId), false)) === true;
}

export async function saveTutorialSeen(gameId: string): Promise<void> {
  await writeJson(tutorialKey(gameId), true);
}
