import { create } from 'zustand';

/**
 * The short pause between Pip dying on screen and the funeral opening. While `fallingId` is
 * set, the pet screen keeps Pip in the yard (lying where it fell) instead of swapping in the
 * headstone. In-memory only.
 */
type DeathBeatState = {
  fallingId: string | null;
  setFallingId: (fallingId: string | null) => void;
};

export const useDeathBeatStore = create<DeathBeatState>()((set) => ({
  fallingId: null,
  setFallingId: (fallingId) => set({ fallingId }),
}));
