import { create } from 'zustand';

interface WalletStoreState {
  balancesByStudent: Record<string, number>;
  setStudentBalance: (studentId: string | number | null | undefined, balance: number) => void;
  clear: () => void;
}

export const useWalletStore = create<WalletStoreState>((set) => ({
  balancesByStudent: {},
  setStudentBalance: (studentId, balance) => {
    if (studentId == null || studentId === '') return;
    const key = String(studentId);
    set((state) => ({
      balancesByStudent: {
        ...state.balancesByStudent,
        [key]: Number(balance || 0),
      },
    }));
  },
  clear: () => set({ balancesByStudent: {} }),
}));

