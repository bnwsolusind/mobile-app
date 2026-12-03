import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export type ColoredModalTone = 'emerald' | 'blue' | 'amber' | 'rose' | 'indigo' | 'purple';

const TONE_GRADIENTS: Record<ColoredModalTone, [string, string, string]> = {
  emerald: ['#059669', '#0D9488', '#047857'],
  blue: ['#2563EB', '#0284C7', '#1D4ED8'],
  amber: ['#D97706', '#EA580C', '#B45309'],
  rose: ['#E11D48', '#DC2626', '#BE123C'],
  indigo: ['#4F46E5', '#4338CA', '#3730A3'],
  purple: ['#7C3AED', '#6D28D9', '#5B21B6'],
};

interface ColoredModalHeaderProps {
  title: string;
  subtitle?: string;
  badgeText?: string;
  icon?: keyof typeof MaterialCommunityIcons.glyphMap;
  tone?: ColoredModalTone;
  onClose?: () => void;
  showHandle?: boolean;
  rightExtra?: React.ReactNode;
}

export const ColoredModalHeader: React.FC<ColoredModalHeaderProps> = ({
  title,
  subtitle,
  badgeText,
  icon = 'information-outline',
  tone = 'emerald',
  onClose,
  showHandle = true,
  rightExtra,
}) => {
  const colors = TONE_GRADIENTS[tone] || TONE_GRADIENTS.emerald;

  return (
    <LinearGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.headerGradient}
    >
      {showHandle && <View style={styles.dragHandle} />}
      <View style={styles.row}>
        <View style={styles.iconSquircle}>
          <MaterialCommunityIcons name={icon} size={20} color="#FFFFFF" />
        </View>

        <View style={styles.textCol}>
          {badgeText ? (
            <View style={styles.badgePill}>
              <Text numberOfLines={1} style={styles.badgeText}>
                {badgeText}
              </Text>
            </View>
          ) : null}
          <Text numberOfLines={2} style={styles.titleText}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.subtitleText}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View style={styles.rightCol}>
          {rightExtra}
          {onClose ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
            >
              <MaterialCommunityIcons name="close" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  headerGradient: {
    paddingTop: 10,
    paddingBottom: 14,
    paddingHorizontal: 16,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  dragHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.42)',
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconSquircle: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  badgePill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  titleText: {
    fontSize: 15.5,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 20,
  },
  subtitleText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: 'rgba(236,253,245,0.92)',
    marginTop: 2,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ColoredModalHeader;

