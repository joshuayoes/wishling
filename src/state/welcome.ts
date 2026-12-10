import { create } from 'zustand';

type WelcomeState = {
  /** In memory only: the welcome poster shows once per app launch. */
  welcomed: boolean;
  dismiss: () => void;
};

export const useWelcomeStore = create<WelcomeState>()((set) => ({
  welcomed: false,
  dismiss: () => set({ welcomed: true }),
}));
