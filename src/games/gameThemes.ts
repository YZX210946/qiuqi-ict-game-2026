export type GameThemeId = 'ivory' | 'sky' | 'sage' | 'coral';

export interface GameTheme {
  id: GameThemeId;
  label: string;
  /** 棋盘缝隙 / 边界的底色。 */
  board: string;
  /** 普通格子的底色。 */
  tile: string;
  /** 数字或主要文字颜色。 */
  text: string;
  /** 分界线 / 描边颜色。 */
  line: string;
  /** 空格或弱底色。 */
  blank: string;
  /** 选中行/列的浅底色。 */
  highlight: string;
  /** 当前选中格的稍深底色。 */
  highlightStrong: string;
}

export const GAME_THEMES: readonly GameTheme[] = [
  {
    id: 'ivory',
    label: '米白',
    board: '#EAE3D8',
    tile: '#FFFDF9',
    text: '#2D2A25',
    line: 'rgba(45, 42, 37, 0.26)',
    blank: 'rgba(45, 42, 37, 0.07)',
    highlight: '#F1ECE3',
    highlightStrong: 'rgba(45, 42, 37, 0.1)',
  },
  {
    id: 'sky',
    label: '海盐',
    board: '#DCE8EF',
    tile: '#F7FBFD',
    text: '#2F5F78',
    line: 'rgba(47, 95, 120, 0.32)',
    blank: 'rgba(47, 95, 120, 0.09)',
    highlight: '#E8F0F4',
    highlightStrong: 'rgba(143, 174, 198, 0.32)',
  },
  {
    id: 'sage',
    label: '抹茶',
    board: '#DDE8DA',
    tile: '#F8FBF6',
    text: '#3E6248',
    line: 'rgba(62, 98, 72, 0.32)',
    blank: 'rgba(62, 98, 72, 0.09)',
    highlight: '#EAF2E7',
    highlightStrong: 'rgba(125, 155, 135, 0.28)',
  },
  {
    id: 'coral',
    label: '珊瑚',
    board: '#F2DDD5',
    tile: '#FFF9F6',
    text: '#A34B39',
    line: 'rgba(163, 75, 57, 0.32)',
    blank: 'rgba(163, 75, 57, 0.09)',
    highlight: '#FAEDE8',
    highlightStrong: 'rgba(224, 138, 114, 0.28)',
  },
];

export function normalizeGameThemeId(value: unknown): GameThemeId {
  if (typeof value === 'string') {
    const found = GAME_THEMES.find((theme) => theme.id === value);
    if (found) return found.id;
  }
  return 'ivory';
}

export function gameThemeById(id: GameThemeId): GameTheme {
  return GAME_THEMES.find((theme) => theme.id === id) ?? GAME_THEMES[0];
}
