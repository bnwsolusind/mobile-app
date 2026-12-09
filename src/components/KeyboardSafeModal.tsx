import React, { useContext, useEffect, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal as RNModal,
  ModalProps,
  Platform,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

/**
 * Mengukur tinggi keyboard aktual secara real-time saat modal terbuka.
 * Hanya mendaftarkan listener ketika `enabled` bernilai true agar modal tertutup nol overhead.
 */
export function useKeyboardHeight(enabled: boolean = true): number {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setKeyboardHeight(0);
      return;
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e?.endCoordinates?.height ?? 0;
      if (h > 0) {
        setKeyboardHeight(h);
      }
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [enabled]);

  return keyboardHeight;
}

/**
 * Pembungkus Modal aman terhadap keyboard Android (termasuk Android 15 edge-to-edge) & iOS.
 * Ketika keyboard tertutup, tata letak 100% identik dengan Modal bawaan (paddingBottom: 0).
 */
export function KeyboardSafeModal({
  visible,
  statusBarTranslucent,
  children,
  ...rest
}: ModalProps) {
  const isModalVisible = Boolean(visible);
  const keyboardHeight = useKeyboardHeight(Platform.OS === 'android' && isModalVisible);
  const insets = useContext(SafeAreaInsetsContext);
  const bottomInset = insets?.bottom ?? 0;

  const effectiveAndroidPadding =
    Platform.OS === 'android' && isModalVisible && keyboardHeight > 0
      ? Math.max(0, keyboardHeight - (statusBarTranslucent ? 0 : Math.min(bottomInset, 48)))
      : 0;

  return (
    <RNModal
      visible={visible}
      statusBarTranslucent={statusBarTranslucent}
      {...rest}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, paddingBottom: effectiveAndroidPadding }}
      >
        {children}
      </KeyboardAvoidingView>
    </RNModal>
  );
}

/**
 * Menggulirkan ScrollView secara otomatis agar elemen/form terfokus dan tombol di bawahnya
 * tetap terlihat di atas keyboard Android setelah viewport mengecil.
 */
export function scrollElementAboveKeyboard({
  elementRef,
  scrollRef,
  currentScrollY,
  keyboardHeight,
  extraBottom = 24,
}: {
  elementRef: React.RefObject<any>;
  scrollRef: React.RefObject<any>;
  currentScrollY: number;
  keyboardHeight: number;
  extraBottom?: number;
}) {
  if (Platform.OS !== 'android' || keyboardHeight <= 0) return;
  const node = elementRef?.current;
  const scroller = scrollRef?.current?.scrollTo
    ? scrollRef.current
    : scrollRef?.current?.getNode?.();
  if (!node || typeof node.measureInWindow !== 'function' || !scroller?.scrollTo) return;
  const windowHeight = Dimensions.get('window').height;
  node.measureInWindow((_x: number, y: number, _w: number, h: number) => {
    if (!Number.isFinite(y) || !Number.isFinite(h)) return;
    const visibleBottom = windowHeight - keyboardHeight - 16;
    const elementBottom = y + h + extraBottom;
    if (elementBottom > visibleBottom) {
      const delta = elementBottom - visibleBottom;
      scroller.scrollTo({ y: Math.max(0, currentScrollY + delta), animated: true });
    }
  });
}

export default KeyboardSafeModal;

