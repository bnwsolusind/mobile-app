import { create } from 'zustand';
import { appFeedback } from './feedbackStore';

export interface PortalGateState {
  allowed: boolean;
  gate_code?: string | null;
  sipdei_status?: string;
  payment_status?: string;
  current_period?: string;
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

const GATE_EXEMPT_ROUTES = new Set([
  'Tagihan',
  'Quran',
  'DoaDzikir',
  'Informasi',
  'ProfilSekolah',
  'Bantuan',
  'Profil',
  'Notifikasi',
]);

export const isGateExemptRoute = (route: string): boolean =>
  GATE_EXEMPT_ROUTES.has(String(route));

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
  if (isGateExemptRoute(route)) {
    return true;
  }

  const storedGate = studentId ? usePortalGateStore.getState().getGate(studentId) : null;
  const gate = storedGate || fallbackGate || null;

  if (!gate || gate.allowed !== false) {
    return true;
  }

  const gateCode = String(gate.gate_code || '').toUpperCase();
  const sipdeiStatus = String(gate.sipdei_status || '').toUpperCase();
  const isNisMissing =
    gateCode === 'CHILD_NIS_NOT_FOUND' ||
    gateCode === 'CHILD_NIS_AMBIGUOUS' ||
    sipdeiStatus === 'NIS_NOT_FOUND' ||
    sipdeiStatus === 'AMBIGUOUS_NIS';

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

