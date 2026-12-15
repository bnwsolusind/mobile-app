import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { UI_COLORS, UI_RADIUS } from './tokens';

type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export default function AppButton({
  label,
  onPress,
  variant = 'filled',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  const palette = {
    filled: { bg: UI_COLORS.primary, border: UI_COLORS.primary, fg: UI_COLORS.white },
    tonal: { bg: UI_COLORS.primaryLight, border: UI_COLORS.primaryBorder, fg: UI_COLORS.primaryDeep },
    outlined: { bg: UI_COLORS.white, border: UI_COLORS.borderStrong, fg: UI_COLORS.text },
    text: { bg: 'transparent', border: 'transparent', fg: UI_COLORS.primary },
    danger: { bg: UI_COLORS.danger, border: UI_COLORS.danger, fg: UI_COLORS.white },
  }[variant];

  const metrics = {
    sm: { py: 8, px: 12, fs: 12, iconSize: 15, radius: UI_RADIUS.sm },
    md: { py: 11, px: 16, fs: 13, iconSize: 18, radius: UI_RADIUS.md },
    lg: { py: 14, px: 20, fs: 14, iconSize: 20, radius: UI_RADIUS.lg },
  }[size];

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === 'text' ? 0 : 1,
          paddingVertical: metrics.py,
          paddingHorizontal: metrics.px,
          borderRadius: metrics.radius,
          opacity: isDisabled ? 0.55 : 1,
          width: fullWidth ? '100%' : undefined,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <>
          {icon ? (
            <MaterialCommunityIcons name={icon} size={metrics.iconSize} color={palette.fg} />
          ) : null}
          <Text numberOfLines={1} style={[styles.label, { color: palette.fg, fontSize: metrics.fs }]}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  label: {
    fontWeight: '800',
    letterSpacing: -0.1,
  },
});
