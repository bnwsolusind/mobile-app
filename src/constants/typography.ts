import { Platform, TextStyle } from 'react-native';

/**
 * ══════════════════════════════════════════════════════════════════════
 * SENIOR UI/UX TYPOGRAPHY DESIGN SYSTEM (HEROUI & SIT MOBILE STANDARD)
 * ══════════════════════════════════════════════════════════════════════
 * Sistem token tipografi tunggal untuk menjamin keselarasan visual (harmony),
 * keterbacaan tinggi (readability), bebas faux-bold kaku di Android,
 * serta transisi mulus dengan konfigurasi tema dinamis (Poppins / Nunito / System).
 */

export type FontWeightVariant =
  | 'regular'
  | 'medium'
  | 'semibold'
  | 'bold'
  | 'extrabold'
  | 'black';

export const FONT_FAMILIES = {
  /**
   * Font Monospace konsisten lintas platform (VA, kuitansi, stempel waktu, token, logs)
   */
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    web: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    default: 'monospace',
  }) as string,

  /**
   * Fallback teks Arab yang ramah harakat untuk Al-Quran, Tahfizh, & Doa
   */
  arabic: Platform.select({
    ios: 'Geeza Pro',
    android: 'serif',
    default: 'serif',
  }) as string,
};

/**
 * Memetakan jenis font dari Web Dashboard + bobot teks menjadi nama font Expo yang sah.
 * Menghindari render engine Android membubuhkan "fake bolding" yang membuat huruf menggumpal.
 */
export function resolveThemeFontFamily(
  familySetting?: 'system' | 'Poppins' | 'Nunito' | string,
  variant: FontWeightVariant = 'regular'
): { fontFamily?: string; fontWeight?: TextStyle['fontWeight'] } {
  if (familySetting === 'Poppins') {
    if (variant === 'bold' || variant === 'extrabold' || variant === 'black') {
      return { fontFamily: 'Poppins_700Bold', fontWeight: 'normal' };
    }
    if (variant === 'semibold' || variant === 'medium') {
      return { fontFamily: 'Poppins_600SemiBold', fontWeight: 'normal' };
    }
    return { fontFamily: 'Poppins_400Regular', fontWeight: 'normal' };
  }

  if (familySetting === 'Nunito') {
    if (variant === 'bold' || variant === 'extrabold' || variant === 'black') {
      return { fontFamily: 'Nunito_700Bold', fontWeight: 'normal' };
    }
    if (variant === 'semibold' || variant === 'medium') {
      return { fontFamily: 'Nunito_600SemiBold', fontWeight: 'normal' };
    }
    return { fontFamily: 'Nunito_400Regular', fontWeight: 'normal' };
  }

  // Fallback Sistem OS (San Francisco di iOS, Roboto di Android)
  // Gunakan bobot terukur (hindari '900' dan '800' di Android agar tidak muddy)
  const osWeightMap: Record<FontWeightVariant, TextStyle['fontWeight']> = {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: Platform.OS === 'ios' ? '800' : '700',
    black: Platform.OS === 'ios' ? '900' : '700',
  };

  return {
    fontWeight: osWeightMap[variant] || '400',
  };
}

/**
 * Token Skala Tipografi Terpadu (Harmonized Typography Scale)
 */
export const TYPOGRAPHY: Record<string, TextStyle> = {
  // ── DISPLAY & HERO TITLES ──
  heroDisplay: {
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.35,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 17,
    lineHeight: 23,
    letterSpacing: -0.25,
    fontWeight: '700',
  },
  pageTitle: {
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
    fontWeight: '700',
  },

  // ── CARDS & SECTION HEADERS ──
  cardTitle: {
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.1,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: -0.05,
    fontWeight: '600',
  },

  // ── BODY TEXT (READABILITY GOLDEN STANDARD) ──
  body: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '400',
  },
  bodyMedium: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
  bodySemiBold: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },

  // ── INTERACTIVE BUTTONS ──
  button: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
    fontWeight: '600',
  },
  buttonSm: {
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: 0.1,
    fontWeight: '600',
  },

  // ── METADATA, BADGES, & TAGS ──
  caption: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
  },
  badge: {
    fontSize: 10.5,
    lineHeight: 14,
    fontWeight: '600',
  },
  micro: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
  },

  // ── MONOSPACE / TECHNICAL CODES ──
  mono: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
  },
  monoSm: {
    fontFamily: FONT_FAMILIES.mono,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '500',
  },

  // ── ARABIC TYPOGRAPHY (TAHFIZH & QURAN) ──
  arabicVerse: {
    fontFamily: FONT_FAMILIES.arabic,
    fontSize: 20,
    lineHeight: 38,
    textAlign: 'right',
    letterSpacing: 0.4,
    fontWeight: '600',
  },
  arabicSurah: {
    fontFamily: FONT_FAMILIES.arabic,
    fontSize: 18,
    lineHeight: 32,
    textAlign: 'right',
    letterSpacing: 0.5,
    fontWeight: '700',
  },
};
