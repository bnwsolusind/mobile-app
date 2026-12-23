/**
 * heroTokens.ts - Unified HeroUI Emerald-Teal Design Tokens for DARELIMANEDU Mobile
 * Shared across Parent/Student screens and Employee dashboards (Guru, Musyrif, TU, Kepsek, Divisi)
 * to guarantee visual consistency without touching business logic.
 */

export const HERO_COLORS = {
  mintBorder: '#B6F6D9',
  emeraldBorder: '#A7F3D0',
  emeraldPrimary: '#059669',
  emeraldDark: '#047857',
  emeraldDeep: '#064E3B',
  emeraldText: '#065F46',
  tealPrimary: '#0D9488',
  pageBgMint: '#ECFDF5',
  pageBgSoft: '#F0FDF4',
  cardBg: '#FFFFFF',
  glassBg: 'rgba(255, 255, 255, 0.22)',
  glassBorder: 'rgba(255, 255, 255, 0.35)',
  subtitleMint: '#CCFBF1',
} as const;

export const HERO_GRADIENTS = {
  emeraldHeader: ['#059669', '#0D9488', '#047857'] as const,
  pageFade: ['rgba(236, 253, 245, 0)', 'rgba(236, 253, 245, 0.45)', '#ECFDF5'] as const,
};

export const HERO_RADII = {
  card: 22,
  kpiCard: 16,
  searchBar: 14,
  iconSquircle: 12,
  pill: 999,
} as const;

export const HERO_CARD_SHADOW = {
  shadowColor: '#059669',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.08,
  shadowRadius: 10,
  elevation: 3,
} as const;

