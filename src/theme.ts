/**
 * 「求其」设计变量。
 * 整体基调：低饱和、暖米色、留白优先。
 */

export const colors = {
  bg: '#F7F4EE',
  bgSoft: '#F0EAE0',
  surface: '#FFFDF9',
  ink: '#2D2A25',
  inkSoft: '#6C655B',
  inkMuted: '#9E978B',
  line: 'rgba(45, 42, 37, 0.09)',
  lineStrong: 'rgba(45, 42, 37, 0.18)',
  coral: '#E08A72',
  coralTint: '#FAE8E0',
  sage: '#7D9B87',
  sageTint: '#E9F0E6',
  sky: '#8FAEC6',
  skyTint: '#E8F0F4',
  sun: '#E7C369',
  white: '#FFFFFF',
  overlay: 'rgba(247, 244, 238, 0.94)',
} as const;

export const radii = {
  sm: 12,
  md: 18,
  lg: 24,
  xl: 30,
  pill: 999,
} as const;

export const spacing = {
  page: 24,
  gutter: 16,
} as const;
