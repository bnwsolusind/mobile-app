import React, { useMemo } from 'react';
import {
  Text as RNText,
  TextProps as RNTextProps,
  StyleSheet,
  TextStyle,
  StyleProp,
} from 'react-native';
import { useMobileConfigStore } from '../../stores/mobileConfigStore';
import {
  TYPOGRAPHY,
  FontWeightVariant,
  resolveThemeFontFamily,
} from '../../constants/typography';

export interface AppTextProps extends RNTextProps {
  /**
   * Token tipografi standar HeroUI / SIT
   */
  variant?: keyof typeof TYPOGRAPHY;
  /**
   * Bobot font semantik (menghindari teks menggumpal di Android)
   */
  weight?: FontWeightVariant;
  /**
   * Apakah teks ikut diskalakan oleh font_scale global (compact/normal/large)
   * Default: true
   */
  scalable?: boolean;
}

export const AppText: React.FC<AppTextProps> = ({
  variant,
  weight,
  scalable = true,
  style,
  children,
  ...rest
}) => {
  const theme = useMobileConfigStore((state) => state.config.theme);
  const fontFamilySetting = theme?.font_family || 'system';
  const fontScaleSetting = theme?.font_scale || 'normal';

  const typeScale = useMemo(() => {
    if (!scalable) return 1;
    if (fontScaleSetting === 'compact') return 0.92;
    if (fontScaleSetting === 'large') return 1.1;
    return 1;
  }, [scalable, fontScaleSetting]);

  // Resolusi bobot eksplisit atau fallback dari token variant
  const effectiveWeight: FontWeightVariant = useMemo(() => {
    if (weight) return weight;
    if (variant) {
      const vStyle = TYPOGRAPHY[variant];
      if (vStyle?.fontWeight === '700' || vStyle?.fontWeight === 'bold') return 'bold';
      if (vStyle?.fontWeight === '600') return 'semibold';
      if (vStyle?.fontWeight === '500') return 'medium';
      if (vStyle?.fontWeight === '800' || vStyle?.fontWeight === '900') return 'bold';
    }
    return 'regular';
  }, [weight, variant]);

  // Resolusi font family dinamis dari tema
  const resolvedFont = useMemo(() => {
    return resolveThemeFontFamily(fontFamilySetting, effectiveWeight);
  }, [fontFamilySetting, effectiveWeight]);

  // Gabungkan style: base variant -> dynamic font -> scaled font/lineHeight -> custom styles
  const computedStyle = useMemo<StyleProp<TextStyle>>(() => {
    const baseVariant = variant ? TYPOGRAPHY[variant] : undefined;
    const flattened = StyleSheet.flatten([baseVariant, style]) || {};

    const scaled: TextStyle = {};
    if (typeScale !== 1) {
      if (typeof flattened.fontSize === 'number') {
        scaled.fontSize = Math.round(flattened.fontSize * typeScale * 10) / 10;
      }
      if (typeof flattened.lineHeight === 'number') {
        scaled.lineHeight = Math.round(flattened.lineHeight * typeScale * 10) / 10;
      }
    }

    return [
      baseVariant,
      resolvedFont,
      style,
      scaled,
    ];
  }, [variant, style, resolvedFont, typeScale]);

  return (
    <RNText style={computedStyle} {...rest}>
      {children}
    </RNText>
  );
};

export default React.memo(AppText);
