/**
 * Design System Tokens — DARELIMANEDU Mobile (Staff / Guru / Musyrif / Pimpinan)
 * Satu sumber kebenaran untuk warna semantik, spasi, radius, dan elevasi.
 */

export const UI_COLORS = {
  // Primary brand (Emerald)
  primary: '#059669',
  primaryDark: '#047857',
  primaryDeep: '#065F46',
  primaryLight: '#ECFDF5',
  primaryBorder: '#A7F3D0',

  // Semantic statuses (ketat, tidak dicampur dengan dekoratif)
  success: '#059669',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',

  warning: '#D97706',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',

  danger: '#E11D48',
  dangerBg: '#FFF1F2',
  dangerBorder: '#FECDD3',

  info: '#0284C7',
  infoBg: '#F0F9FF',
  infoBorder: '#BAE6FD',

  // Neutral surfaces & typography
  background: '#F0FDF4',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textHint: '#94A3B8',
  white: '#FFFFFF',
  backdrop: 'rgba(15, 23, 42, 0.55)',
} as const;

export const UI_SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const UI_RADIUS = {
  sm: 10,
  md: 14,
  lg: 16,
  xl: 20,
  xxl: 24,
  sheet: 28,
  full: 9999,
} as const;

export const UI_SHADOW = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  floating: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
} as const;
