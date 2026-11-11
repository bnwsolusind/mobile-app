import { SafeAreaProvider } from 'react-native-safe-area-context';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider, MD3LightTheme, configureFonts } from 'react-native-paper';
import { useFonts } from 'expo-font';
import * as ExpoSplashScreen from 'expo-splash-screen';
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BottomTabs from './src/navigation/BottomTabs';
import LoginScreen from './src/screens/LoginScreen';
import SplashScreen from './src/screens/SplashScreen';
import OnboardingScreen, { ONBOARDING_STORAGE_KEY } from './src/screens/OnboardingScreen';
import MaintenanceScreen from './src/screens/MaintenanceScreen';
import UpdateRequiredScreen from './src/screens/UpdateRequiredScreen';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import NetworkStatusBar from './src/components/NetworkStatusBar';
import GlobalFeedbackContainer from './src/components/GlobalFeedbackContainer';
import { useAuthStore } from './src/stores/authStore';
import { useMobileConfigStore } from './src/stores/mobileConfigStore';
import { useServerConfigStore } from './src/stores/serverConfigStore';
import { offlineCache } from './src/utils/offlineCache';
import { isForceUpdateRequired } from './src/utils/semver';

const CURRENT_APP_VERSION = '1.0.0';

function isValidHex(color: string | undefined): boolean {
  if (!color || typeof color !== 'string') return false;
  return /^#[0-9A-Fa-f]{6}$/.test(color.trim());
}

export default function App() {
  const token = useAuthStore((state) => state.token);
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const hydrateAuth = useAuthStore((state) => state.hydrate);

  const [splashFinished, setSplashFinished] = useState(false);
  const handleSplashFinish = React.useCallback(() => {
    setSplashFinished(true);
  }, []);
  const { width: screenWidth } = useWindowDimensions();
  const [onboardingHydrated, setOnboardingHydrated] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [isTransitioningFromOnboarding, setIsTransitioningFromOnboarding] = useState(false);
  const onboardingTransitionAnim = useRef(new Animated.Value(0)).current;
  const handleOnboardingFinish = React.useCallback(() => {
    setIsTransitioningFromOnboarding((active) => (active ? active : true));
  }, []);
  const [fontTimeout, setFontTimeout] = useState(false);
  const [forceHideSplash, setForceHideSplash] = useState(false);

  const config = useMobileConfigStore((state) => state.config);
  const configHydrated = useMobileConfigStore((state) => state.isHydrated);
  const hydrateConfig = useMobileConfigStore((state) => state.hydrate);
  const refreshConfig = useMobileConfigStore((state) => state.refresh);

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
  });

  useEffect(() => {
    // 0. Background self-cleaning offline cache (bebas dari penumpukan cache & SQLITE_FULL)
    void offlineCache.autoClean();

    // 1. Hydrate auth session from storage
    void hydrateAuth();

    // 1b. Check if onboarding was completed (fresh install walkthrough)
    void AsyncStorage.getItem(ONBOARDING_STORAGE_KEY)
      .then((val) => {
        setOnboardingCompleted(val === 'true');
      })
      .catch(() => {
        setOnboardingCompleted(false);
      })
      .finally(() => {
        setOnboardingHydrated(true);
      });

    // 2. Hydrate dynamic server config, then hydrate & refresh app config
    void useServerConfigStore.getState().hydrate().then(() => {
      void hydrateConfig().then(() => {
        void refreshConfig();
      });
    });

    // 3. Pastikan splash screen native OS segera tertutup jika masih aktif
    void ExpoSplashScreen.hideAsync().catch(() => {});

    // 4. Font fallback timeout: batas cepat 1.2 detik agar tidak menghambat pembukaan aplikasi
    const fontTimer = setTimeout(() => setFontTimeout(true), 1200);

    // 5. Maximum splash timeout guard: jaminan transisi maksimal 3.0 detik (mencegah stuck)
    const maxSplashTimer = setTimeout(() => {
      setForceHideSplash(true);
      void ExpoSplashScreen.hideAsync().catch(() => {});
    }, 3000);

    return () => {
      clearTimeout(fontTimer);
      clearTimeout(maxSplashTimer);
    };
  }, []);

  const fontsReady = fontsLoaded || fontTimeout;
  const showingSplash =
    !forceHideSplash &&
    (!isHydrated || !configHydrated || !onboardingHydrated || !splashFinished || !fontsReady);

  useEffect(() => {
    if (!isTransitioningFromOnboarding) return;
    onboardingTransitionAnim.setValue(0);
    const transition = Animated.timing(onboardingTransitionAnim, {
      toValue: 1,
      duration: 420,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    });
    transition.start(({ finished }) => {
      if (finished) {
        setOnboardingCompleted(true);
        setIsTransitioningFromOnboarding(false);
      }
    });
    return () => {
      transition.stop();
    };
  }, [isTransitioningFromOnboarding, onboardingTransitionAnim]);

  useEffect(() => {
    // Sembunyikan native splash screen segera setelah React Native siap me-render UI
    // sehingga Splash Screen 2 (In-App dengan background gedung, animasi logo & progress bar) tampil
    if (fontsReady) {
      void ExpoSplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady]);

  // Runtime Guards: Maintenance & Force Update
  const isMaintenance = Boolean(config.system?.maintenance_mode);
  const isForceUpdate = isForceUpdateRequired(
    CURRENT_APP_VERSION,
    config.system?.min_app_version || '1.0.0',
    Boolean(config.system?.force_update)
  );

  // Dynamic Theme & Safe Fallbacks (Default Identity: #18A165)
  const theme = config.theme;
  const primaryColor = isValidHex(theme.primary_color) ? theme.primary_color : '#18A165';
  const secondaryColor = isValidHex(theme.secondary_color) ? theme.secondary_color : '#22C57E';
  const accentColor = isValidHex(theme.accent_color) ? theme.accent_color : '#F59E0B';
  const backgroundColor = isValidHex(theme.background_color) ? theme.background_color : '#F7F9FC';
  const surfaceColor = isValidHex(theme.surface_color) ? theme.surface_color : '#FFFFFF';
  const textColor = isValidHex(theme.text_color) ? theme.text_color : '#0F172A';

  const fontFamily =
    fontsLoaded && theme.font_family === 'Poppins'
      ? 'Poppins_400Regular'
      : fontsLoaded && theme.font_family === 'Nunito'
      ? 'Nunito_400Regular'
      : undefined;

  const baseFonts = (() => {
    try {
      return fontFamily ? configureFonts({ config: { fontFamily } as any }) : MD3LightTheme.fonts;
    } catch {
      // Fallback aman: jangan biarkan configureFonts melempar
      // "Object is not a function" dan meruntuhkan seluruh App.
      return MD3LightTheme.fonts;
    }
  })();
  const typeScale =
    theme.font_scale === 'compact' ? 0.92 : theme.font_scale === 'large' ? 1.1 : 1;

  const fonts = (() => {
    try {
      return Object.fromEntries(
        Object.entries(baseFonts).map(([name, value]) => [
          name,
          value && typeof value === 'object' && 'fontSize' in (value as object)
            ? {
                ...(value as Record<string, unknown>),
                fontSize: (value as any).fontSize * typeScale,
                lineHeight: (value as any).lineHeight * typeScale,
              }
            : value,
        ])
      ) as unknown as typeof MD3LightTheme.fonts;
    } catch {
      return MD3LightTheme.fonts;
    }
  })();

  return (
    <SafeAreaProvider>
      <ErrorBoundary onReset={() => void refreshConfig()}>
      <PaperProvider
        theme={{
          ...MD3LightTheme,
          fonts,
          colors: {
            ...MD3LightTheme.colors,
            primary: primaryColor,
            secondary: secondaryColor,
            tertiary: accentColor,
            background: backgroundColor,
            surface: surfaceColor,
            onSurface: textColor,
          },
        }}
      >
        {/* Main Content Rendered Underneath for Seamless Transition */}
        {isMaintenance ? (
          <MaintenanceScreen />
        ) : isForceUpdate ? (
          <UpdateRequiredScreen currentVersion={CURRENT_APP_VERSION} />
        ) : (
          <View style={styles.transitionStage}>
            {(onboardingCompleted ||
              isTransitioningFromOnboarding ||
              !(config.onboarding?.enabled ?? true)) && (
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  isTransitioningFromOnboarding && {
                    transform: [
                      {
                        translateX: onboardingTransitionAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [screenWidth, 0],
                        }),
                      },
                    ],
                    opacity: onboardingTransitionAnim.interpolate({
                      inputRange: [0, 0.2, 1],
                      outputRange: [0.9, 1, 1],
                    }),
                  },
                ]}
              >
                {token ? <BottomTabs /> : <LoginScreen />}
              </Animated.View>
            )}

            {(!onboardingCompleted || isTransitioningFromOnboarding) &&
              (config.onboarding?.enabled ?? true) && (
                <Animated.View
                  pointerEvents={isTransitioningFromOnboarding ? 'none' : 'auto'}
                  style={[
                    StyleSheet.absoluteFill,
                    isTransitioningFromOnboarding && {
                      transform: [
                        {
                          translateX: onboardingTransitionAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, -screenWidth],
                          }),
                        },
                      ],
                      opacity: onboardingTransitionAnim.interpolate({
                        inputRange: [0, 0.85, 1],
                        outputRange: [1, 0.92, 0.75],
                      }),
                    },
                  ]}
                >
                  <OnboardingScreen onFinish={handleOnboardingFinish} />
                </Animated.View>
              )}
          </View>
        )}

        {/* Dynamic Overlay: SplashScreen Dissolves Smoothly on Top */}
        {showingSplash && (
          <SplashScreen onFinish={handleSplashFinish} />
        )}
        {!showingSplash && <NetworkStatusBar />}
        <GlobalFeedbackContainer />
        <StatusBar
          hidden={true}
          style={
            showingSplash || (!onboardingCompleted && (config.onboarding?.enabled ?? true))
              ? 'light'
              : !token || isMaintenance
              ? 'light'
              : 'dark'
          }
        />
      </PaperProvider>
    </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  transitionStage: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#18A165',
  },
});
