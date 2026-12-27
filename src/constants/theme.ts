/**
 * PlayArena 10-foot TV Design System.
 * High contrast dark surfaces, overscan-safe margins, crisp focus rings, and tabular numerals.
 */
export const COLORS = {
  // Base canvas
  bg: '#060A13',
  bgElevated: '#0C1222',
  surface: '#111A2E',
  surfaceHover: '#17233D',
  surfaceMuted: '#0A0F1C',

  // Borders
  border: 'rgba(148, 163, 184, 0.16)',
  borderStrong: 'rgba(148, 163, 184, 0.30)',

  // Text
  text: '#F8FAFC',
  textSecondary: '#A3B3CC',
  textMuted: '#6D7F9C',

  // Brand & Status Accents
  cyan: '#00E5FF',
  cyanSoft: 'rgba(0, 229, 255, 0.14)',
  cyanBorder: 'rgba(0, 229, 255, 0.45)',

  indigo: '#7C5CFF',
  indigoSoft: 'rgba(124, 92, 255, 0.16)',

  green: '#22C55E',
  greenSoft: 'rgba(34, 197, 94, 0.14)',
  greenBorder: 'rgba(34, 197, 94, 0.42)',

  amber: '#F59E0B',
  amberSoft: 'rgba(245, 158, 11, 0.16)',
  amberBorder: 'rgba(245, 158, 11, 0.50)',

  red: '#EF4444',
  redSoft: 'rgba(239, 68, 68, 0.16)',
  redBorder: 'rgba(239, 68, 68, 0.50)',

  focusRing: '#00E5FF',
  focusGlow: 'rgba(0, 229, 255, 0.32)',
} as const;

export const TV_SAFE = {
  /** Standard ~5% horizontal / vertical overscan-safe padding for 1080p/4K TVs */
  paddingX: 48,
  paddingY: 32,
  gapSm: 12,
  gapMd: 20,
  gapLg: 28,
  radiusSm: 10,
  radiusMd: 16,
  radiusLg: 24,
  radiusXl: 32,
} as const;

export const TYPOGRAPHY = {
  timerHero: 104,
  timerLarge: 76,
  codeDisplay: 68,
  titleXl: 44,
  titleLg: 32,
  titleMd: 24,
  bodyLg: 20,
  body: 17,
  caption: 14,
  micro: 12,
} as const;
