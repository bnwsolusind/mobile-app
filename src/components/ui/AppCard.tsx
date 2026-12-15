import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { UI_COLORS, UI_RADIUS, UI_SHADOW } from './tokens';

type CardVariant = 'elevated' | 'outlined' | 'filled';

export function AppCard({
  children,
  variant = 'elevated',
  style,
}: {
  children: React.ReactNode;
  variant?: CardVariant;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        styles.cardBase,
        variant === 'elevated' && styles.cardElevated,
        variant === 'outlined' && styles.cardOutlined,
        variant === 'filled' && styles.cardFilled,
        style,
      ]}
    >
      {children}
    </View>
  );
}

type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function AppBadge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const palette = {
    success: { bg: UI_COLORS.successBg, border: UI_COLORS.successBorder, fg: UI_COLORS.primaryDeep },
    warning: { bg: UI_COLORS.warningBg, border: UI_COLORS.warningBorder, fg: '#92400E' },
    danger: { bg: UI_COLORS.dangerBg, border: UI_COLORS.dangerBorder, fg: '#9F1239' },
    info: { bg: UI_COLORS.infoBg, border: UI_COLORS.infoBorder, fg: '#075985' },
    neutral: { bg: UI_COLORS.surfaceMuted, border: UI_COLORS.border, fg: UI_COLORS.textSecondary },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text numberOfLines={1} style={[styles.badgeText, { color: palette.fg }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cardBase: {
    borderRadius: UI_RADIUS.xl,
    padding: 16,
  },
  cardElevated: {
    backgroundColor: UI_COLORS.surface,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
    ...UI_SHADOW.card,
  },
  cardOutlined: {
    backgroundColor: UI_COLORS.surface,
    borderWidth: 1,
    borderColor: UI_COLORS.borderStrong,
  },
  cardFilled: {
    backgroundColor: UI_COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: UI_COLORS.border,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: UI_RADIUS.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
});
