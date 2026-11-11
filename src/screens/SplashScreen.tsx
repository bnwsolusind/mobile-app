import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PARENT_HOME_BG = require('../../assets/parent_home_bg.jpg');
const DARELIMAN_EMBLEM = require('../../assets/dareliman_emblem_centered.png');
const DARELIMAN_EDU_TEXT = require('../../assets/dareliman_edu_text_v2.png');

interface SplashScreenProps {
  onFinish?: () => void;
  duration?: number;
}

export default function SplashScreen({ onFinish, duration = 1600 }: SplashScreenProps) {
  const insets = useSafeAreaInsets();
  const progressAnim = useRef(new Animated.Value(0)).current;
  const subContentAnim = useRef(new Animated.Value(0)).current;
  const exitFadeAnim = useRef(new Animated.Value(1)).current;
  const [progressPercent, setProgressPercent] = useState(0);
  const didFinishRef = useRef(false);

  const triggerFinish = useCallback(() => {
    if (!didFinishRef.current) {
      didFinishRef.current = true;
      progressAnim.stopAnimation();
      setProgressPercent(100);
      Animated.timing(exitFadeAnim, {
        toValue: 0,
        duration: 380,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        useNativeDriver: true,
      }).start(() => {
        if (onFinish) onFinish();
      });
    }
  }, [onFinish, progressAnim, exitFadeAnim]);

  useEffect(() => {
    // Smooth fade-in for subtitles and progress bar while logo remains stable
    Animated.timing(subContentAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();

    // Track percentage in real-time
    const listenerId = progressAnim.addListener(({ value }) => {
      setProgressPercent(Math.round(value * 100));
    });

    // Progress bar animation
    Animated.timing(progressAnim, {
      toValue: 1,
      duration,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      useNativeDriver: false,
    }).start(() => {
      triggerFinish();
    });

    // Unconditional safety timer to guarantee transition (never hangs)
    const safetyTimer = setTimeout(() => {
      triggerFinish();
    }, duration + 100);

    return () => {
      progressAnim.removeListener(listenerId);
      clearTimeout(safetyTimer);
    };
  }, [duration, triggerFinish, progressAnim, subContentAnim]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View style={[styles.container, { opacity: exitFadeAnim }]}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={triggerFinish}
        accessibilityRole="button"
        accessibilityLabel="Lanjutkan ke aplikasi"
      >
        {/* Background Gedung Sekolah & Masjid (Identik dengan Layar Login) */}
        <Image
          source={PARENT_HOME_BG}
          style={[StyleSheet.absoluteFill, styles.bgImage]}
          resizeMode="cover"
        />
        {/* Overlay gradien halus berbasis warna #18A165 identik dengan layar login */}
        <LinearGradient
          colors={['rgba(24, 161, 101, 0.35)', 'rgba(24, 161, 101, 0.72)', 'rgba(18, 128, 80, 0.94)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/* Soft Decorative Ambient Circles */}
        <View style={styles.topRightDecorCircle} />
        <View style={styles.bottomLeftDecorCircle} />
        <View style={styles.midRightDecorDot} />

        {/* Center Branding Content — absolutely centered, offset upward slightly to leave room for progress bar */}
        <View style={styles.brandingWrapper}>
          <View style={styles.content}>
            <Image
              source={DARELIMAN_EMBLEM}
              style={styles.logoImage}
              resizeMode="contain"
            />

            <Image
              source={DARELIMAN_EDU_TEXT}
              style={styles.brandTextImage}
              resizeMode="contain"
            />

            {/* Subtitle: PLATFORM PENDIDIKAN TERINTEGRASI & YAYASAN DAR EL IMAN */}
            <Animated.View style={[styles.subTextContainer, { opacity: subContentAnim }]}>
              <Text style={styles.brandSubtitleLine1}>PLATFORM PENDIDIKAN TERINTEGRASI</Text>
              <Text style={styles.brandSubtitleLine2}>YAYASAN DAR EL IMAN</Text>
            </Animated.View>
          </View>
        </View>

        {/* Bottom Loading Progress Section */}
        <Animated.View
          style={[
            styles.bottomSection,
            {
              paddingBottom: Math.max(insets.bottom, 24),
              opacity: subContentAnim,
            },
          ]}
        >
          <View style={styles.progressHeaderRow}>
            <Text style={styles.loadingStatusText}>Memuat aplikasi...</Text>
            <Text style={styles.percentText}>{progressPercent}%</Text>
          </View>

          {/* Progress Bar Track & Fill */}
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>

          {/* App Version Info */}
          <Text style={styles.versionText}>Versi 1.0.0</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#087340',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  bgImage: {
    width: '100%',
    height: '100%',
    opacity: 0.88,
  },
  // Decorative ambient circles
  topRightDecorCircle: {
    position: 'absolute',
    top: 50,
    right: -80,
    width: 330,
    height: 330,
    borderRadius: 165,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    pointerEvents: 'none',
  },
  bottomLeftDecorCircle: {
    position: 'absolute',
    bottom: 150,
    left: -90,
    width: 270,
    height: 270,
    borderRadius: 135,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    pointerEvents: 'none',
  },
  midRightDecorDot: {
    position: 'absolute',
    top: '64%',
    right: 42,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    pointerEvents: 'none',
  },
  brandingWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    // leave ~110px at the bottom for the progress bar section
    bottom: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  logoImage: {
    width: 100,
    height: 100,
  },
  brandTextImage: {
    width: 270,
    height: 48,
    marginTop: 8,
  },
  subTextContainer: {
    alignItems: 'center',
    width: '100%',
    marginTop: 6,
  },
  brandSubtitleLine1: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 2.2,
    textAlign: 'center',
    marginTop: 4,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  brandSubtitleLine2: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.92)',
    letterSpacing: 2.5,
    textAlign: 'center',
    marginTop: 2,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  // Bottom Progress Section
  bottomSection: {
    position: 'absolute',
    bottom: 24,
    left: 28,
    right: 28,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  loadingStatusText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.92)',
  },
  percentText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  progressTrack: {
    width: '100%',
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  versionText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.75)',
    textAlign: 'center',
    marginTop: 28,
  },
});
