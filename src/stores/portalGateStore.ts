import { create } from 'zustand';
import { appFeedback } from './feedbackStore';

export interface PortalGateState {
  allowed: boolean;
  gate_code?: string | null;
  sipdei_status?: string;
  payment_status?: string;
  current_period?: string;
  cbt_enabled?: boolean;
  unlocked_menus?: string[];
  manual_partial_unlock?: boolean;
  reason?: string | null;
  message?: string | null;
  student?: {
    id?: string;
    full_name?: string;
    nis?: string;
    unit_name?: string;
  };
}

interface PortalGateStore {
  gatesByStudent: Record<string, PortalGateState>;
  setGate: (studentId: string | number, gate: PortalGateState) => void;
  getGate: (studentId?: string | number | null) => PortalGateState | null;
  clearStudent: (studentId: string | number) => void;
  clearAll: () => void;
}

export const usePortalGateStore = create<PortalGateStore>((set, get) => ({
  gatesByStudent: {},
  setGate: (studentId, gate) =>
    set((state) => ({
      gatesByStudent: {
        ...state.gatesByStudent,
        [String(studentId)]: gate,
      },
    })),
  getGate: (studentId) => {
    if (!studentId) return null;
    return get().gatesByStudent[String(studentId)] || null;
  },
  clearStudent: (studentId) =>
    set((state) => {
      const next = { ...state.gatesByStudent };
      delete next[String(studentId)];
      return { gatesByStudent: next };
    }),
  clearAll: () => set({ gatesByStudent: {} }),
}));

const ROUTE_TO_MENU_KEY: Record<string, string> = {
  Tagihan: 'bills',
  Bills: 'bills',
  Quran: 'quran',
  DoaDzikir: 'doa',
  HomeScreen: 'ringkasan',
  Profil: 'profile',
  Informasi: 'announcements',
  Jadwal: 'schedules',
  Materi: 'materials',
  Tugas: 'assignments',
  Tahfizh: 'tahfizh',
  Nilai: 'grades',
  KomentarGuru: 'student-notes',
  Komentar: 'student-notes',
  Pelanggaran: 'discipline',
  Mutabaah: 'mutabaah',
  Absensi: 'attendance',
  Perizinan: 'attendance',
  BoardingServices: 'mutabaah',
  KisiKisi: 'kisi',
  BankSoal: 'kisi',
  Ujian: 'ujian',
  CbtExams: 'ujian',
  Hasil: 'hasil',
  Chat: 'student-notes',
  Kalender: 'schedules',
};

const UTILITY_ROUTES = new Set(['Bantuan', 'ProfilSekolah', 'Notifikasi', 'Pengaturan']);

export const isNisMissingGate = (gate?: PortalGateState | null): boolean => {
  if (!gate || gate.allowed !== false) return false;
  if (gate.manual_partial_unlock) return false;
  const gateCode = String(gate.gate_code || '').toUpperCase();
  const sipdeiStatus = String(gate.sipdei_status || '').toUpperCase();
  return (
    gateCode === 'CHILD_NIS_NOT_FOUND' ||
    gateCode === 'CHILD_NIS_AMBIGUOUS' ||
    sipdeiStatus === 'NIS_NOT_FOUND' ||
    sipdeiStatus === 'AMBIGUOUS_NIS'
  );
};

export const isRouteLockedByGate = (
  route: string,
  gate?: PortalGateState | null
): boolean => {
  if (!gate || gate.allowed !== false) {
    return false;
  }

  // 1. Cek NIS tidak ada di SIPDEI lebih dulu: kunci SEMUA menu siswa (tidak ada pengecualian)
  if (isNisMissingGate(gate)) {
    return true;
  }

  const routeName = String(route);
  if (UTILITY_ROUTES.has(routeName)) {
    return false;
  }

  // 2. Jika SPP tertunggak, baca daftar menu yang dibuka dari Pengaturan backend (unlocked_menus)
  // Default: Tagihan SPP ('bills'), Al-Qur'an ('quran'), Doa & Dzikir Harian ('doa') tetap dibuka
  const unlockedMenus =
    Array.isArray(gate.unlocked_menus) && gate.unlocked_menus.length > 0
      ? gate.unlocked_menus
      : ['bills', 'quran', 'doa'];
  const menuKey = ROUTE_TO_MENU_KEY[routeName];
  if (!menuKey) {
    return true;
  }
  return !unlockedMenus.includes(menuKey);
};

export const isGateExemptRoute = (
  route: string,
  gate?: PortalGateState | null
): boolean => !isRouteLockedByGate(route, gate);

/**
 * Memeriksa apakah akses ke route siswa terkunci oleh payment gate.
 * Mengembalikan true jika akses DIIZINKAN, atau false jika TERKUNCI (dan menampilkan alert).
 */
export const checkPortalGateAccess = (
  route: string,
  studentId?: string | number | null,
  fallbackGate?: PortalGateState | null,
  navigation?: any,
  onNavigateToBills?: () => void,
  onDismiss?: () => void
): boolean => {
  const storedGate = studentId ? usePortalGateStore.getState().getGate(studentId) : null;
  const gate = storedGate || fallbackGate || null;

  if (!isRouteLockedByGate(route, gate) || !gate) {
    return true;
  }

  const isNisMissing = isNisMissingGate(gate);

  if (isNisMissing) {
    const nisMsg =
      gate.message ||
      gate.reason ||
      'NIS siswa tidak terdaftar di sistem SIPDEI. Menu siswa terkunci, harap menghubungi Admin Sekolah.';
    appFeedback.warning('Menu Siswa Terkunci', nisMsg, {
      itemName: gate.student?.full_name,
      category: 'Verifikasi NIS SIPDEI',
      actionLabel: 'Tutup',
      onClose: onDismiss,
    });
    return false;
  }

  const msg =
    gate.message ||
    gate.reason ||
    'Tolong lakukan pembayaran yang tertunggak terlebih dahulu untuk membuka akses menu siswa.';

  let didConfirm = false;
  appFeedback.show({
    type: 'confirm',
    title: 'Pembayaran Tertunggak',
    message: msg,
    itemName: gate.student?.full_name,
    category: gate.current_period ? `Tagihan Periode ${gate.current_period}` : 'Tagihan SPP',
    confirmText: 'Lihat Tagihan',
    cancelText: 'Tutup',
    isDestructive: false,
    onConfirm: () => {
      didConfirm = true;
      onNavigateToBills?.();
      if (navigation) {
        navigation.navigate(
          'Tagihan',
          studentId
            ? {
                child_id: String(studentId),
                student_id: String(studentId),
                single_child_only: true,
              }
            : undefined
        );
      }
    },
    onClose: () => {
      if (!didConfirm) {
        onDismiss?.();
      }
    },
  });

  return false;
};

