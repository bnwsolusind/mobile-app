import { useState, useRef, useCallback, useMemo, useEffect } from 'react';

export interface UseCarouselFilterProps<T> {
  items: T[];
  keyExtractor: (item: T) => string;
  initialKey?: string;
  onKeyChange?: (item: T, key: string, index: number) => void;
}

export interface UseCarouselFilterReturn<T> {
  activeKey: string;
  activeIndex: number;
  activeItem: T | null;
  visualDotIndex: number | null;
  currentActiveDotIndex: number;
  setVisualDotIndex: (idx: number | null) => void;
  selectByKey: (key: string, isDirectTap?: boolean) => void;
  selectByIndex: (index: number, isDirectTap?: boolean) => void;
  lockProgrammaticScroll: (durationMs?: number) => void;
  isProgrammaticScrollRef: React.MutableRefObject<boolean>;
  lastDirectTapTimeRef: React.MutableRefObject<number>;
  isUserDraggingRef: React.MutableRefObject<boolean>;
}

export function useCarouselFilter<T>({
  items,
  keyExtractor,
  initialKey,
  onKeyChange,
}: UseCarouselFilterProps<T>): UseCarouselFilterReturn<T> {
  const itemsRef = useRef<T[]>(items);
  itemsRef.current = items;
  const keyExtractorRef = useRef(keyExtractor);
  keyExtractorRef.current = keyExtractor;
  const onKeyChangeRef = useRef(onKeyChange);
  onKeyChangeRef.current = onKeyChange;

  const [activeKey, setActiveKey] = useState<string>(() => {
    if (initialKey && items.some(item => keyExtractorRef.current(item) === initialKey)) {
      return initialKey;
    }
    return items.length > 0 ? keyExtractorRef.current(items[0]) : '';
  });

  const [visualDotIndex, setVisualDotIndex] = useState<number | null>(null);

  const lastDirectTapTimeRef = useRef<number>(0);
  const isProgrammaticScrollRef = useRef<boolean>(false);
  const programmaticScrollTimerRef = useRef<any>(null);
  const isUserDraggingRef = useRef<boolean>(false);
  const lastEmittedKeyRef = useRef<string>('');

  const prevInitialKeyRef = useRef<string | undefined>(initialKey);

  // Sinkronisasi HANYA jika initialKey atau daftar items berubah dari luar
  useEffect(() => {
    const initialKeyChanged = prevInitialKeyRef.current !== initialKey;
    prevInitialKeyRef.current = initialKey;

    if (initialKeyChanged && initialKey && items.some(item => keyExtractorRef.current(item) === initialKey)) {
      lastEmittedKeyRef.current = initialKey;
      setActiveKey(initialKey);
      return;
    }

    if (items.length > 0 && (!activeKey || !items.some(item => keyExtractorRef.current(item) === activeKey))) {
      const fallback = initialKey && items.some(item => keyExtractorRef.current(item) === initialKey)
        ? initialKey
        : keyExtractorRef.current(items[0]);
      lastEmittedKeyRef.current = fallback;
      setActiveKey(fallback);
    }
  }, [initialKey, items, activeKey]);

  // Turunkan index aktif secara deklaratif murni
  const activeIndex = useMemo(() => {
    const idx = items.findIndex(item => keyExtractorRef.current(item) === activeKey);
    return idx >= 0 ? idx : 0;
  }, [items, activeKey]);

  // Turunkan item data aktif
  const activeItem = useMemo(() => {
    return items[activeIndex] || null;
  }, [items, activeIndex]);

  // Real-time dot indicator saat gesture dragging berlangsung
  const currentActiveDotIndex = visualDotIndex !== null ? visualDotIndex : activeIndex;

  const lockProgrammaticScroll = useCallback((durationMs = 650) => {
    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current) {
      clearTimeout(programmaticScrollTimerRef.current);
    }
    programmaticScrollTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, durationMs);
  }, []);

  const selectByKey = useCallback((key: string, isDirectTap = false) => {
    const currentItems = itemsRef.current;
    if (currentItems.length === 0) return;
    const targetIdx = currentItems.findIndex(item => keyExtractorRef.current(item) === key);
    if (targetIdx < 0) return;

    if (isDirectTap) {
      lastDirectTapTimeRef.current = Date.now();
      lockProgrammaticScroll(650);
    }

    setActiveKey(key);
    const targetItem = currentItems[targetIdx];
    const cb = onKeyChangeRef.current;
    if (cb && lastEmittedKeyRef.current !== key) {
      lastEmittedKeyRef.current = key;
      cb(targetItem, key, targetIdx);
    }
  }, [lockProgrammaticScroll]);

  const selectByIndex = useCallback((index: number, isDirectTap = false) => {
    const currentItems = itemsRef.current;
    if (currentItems.length === 0) return;
    const clamped = Math.max(0, Math.min(currentItems.length - 1, index));
    const targetItem = currentItems[clamped];
    const key = keyExtractorRef.current(targetItem);

    if (isDirectTap) {
      lastDirectTapTimeRef.current = Date.now();
      lockProgrammaticScroll(650);
    }

    setActiveKey(key);
    const cb = onKeyChangeRef.current;
    if (cb && lastEmittedKeyRef.current !== key) {
      lastEmittedKeyRef.current = key;
      cb(targetItem, key, clamped);
    }
  }, [lockProgrammaticScroll]);

  return {
    activeKey,
    activeIndex,
    activeItem,
    visualDotIndex,
    currentActiveDotIndex,
    setVisualDotIndex,
    selectByKey,
    selectByIndex,
    lockProgrammaticScroll,
    isProgrammaticScrollRef,
    lastDirectTapTimeRef,
    isUserDraggingRef,
  };
}
