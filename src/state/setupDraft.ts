import { create } from 'zustand';

import { DEMO_NAME, DEMO_WISH } from '@/domain/seed';
import type { WishIntent } from '@/domain/wishling';

/** In-memory answers while the user walks wish → connect → name. Not persisted. */
type SetupDraftState = {
  intent: WishIntent;
  goal: string;
  name: string;
  setIntent: (intent: WishIntent) => void;
  setGoal: (goal: string) => void;
  setName: (name: string) => void;
  reset: () => void;
};

const INITIAL_DRAFT = { intent: DEMO_WISH.intent, goal: DEMO_WISH.goal, name: DEMO_NAME };

export const useSetupDraftStore = create<SetupDraftState>()((set) => ({
  ...INITIAL_DRAFT,
  setIntent: (intent) => set({ intent }),
  setGoal: (goal) => set({ goal }),
  setName: (name) => set({ name }),
  reset: () => set(INITIAL_DRAFT),
}));
