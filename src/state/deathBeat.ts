import { create } from 'zustand';

/**
 * The short scene between Pip dying on screen and the grave appearing. While `fallingId` is set,
 * the pet screen keeps Pip in the yard (lying where it fell) instead of the headstone; while
 * `veiled` is set, a soft dusk covers the yard so the swap to the headstone never pops.
 * In-memory only.
 */
type DeathBeatState = {
  fallingId: string | null;
  veiled: boolean;
  setFallingId: (fallingId: string | null) => void;
  setVeiled: (veiled: boolean) => void;
};

export const useDeathBeatStore = create<DeathBeatState>()((set) => ({
  fallingId: null,
  veiled: false,
  setFallingId: (fallingId) => set({ fallingId }),
  setVeiled: (veiled) => set({ veiled }),
}));
