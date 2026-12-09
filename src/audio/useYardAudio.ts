import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import type { YardHapticKind } from '@/scene/yardInteractionState';

import { soundForYardEvent, volumeForSound, type YardSound } from './yardSoundCues';

/** Carter's synthesized yard Foley (scripts/generate-yard-sounds.mjs). */
const YARD_SOUND_ASSETS: Record<YardSound, number> = {
  'pad-left': require('../../assets/audio/yard/pad-left.wav'),
  'pad-right': require('../../assets/audio/yard/pad-right.wav'),
  coo: require('../../assets/audio/yard/coo.wav'),
  swing: require('../../assets/audio/yard/swing.wav'),
  'apple-rustle': require('../../assets/audio/yard/apple-rustle.wav'),
  'apple-plop': require('../../assets/audio/yard/apple-plop.wav'),
  'gate-open': require('../../assets/audio/yard/gate-open.wav'),
  'gate-close': require('../../assets/audio/yard/gate-close.wav'),
  'health-up': require('../../assets/audio/yard/health-up.wav'),
  'health-down': require('../../assets/audio/yard/health-down.wav'),
};

/** Petting fires many haptic ticks; Pip coos at most this often. */
const COO_MIN_GAP_MS = 900;

/**
 * Yard sound effects, played natively. The 3D scene lives in a WebView, so it can't use
 * expo-audio itself: yard moments already cross the bridge as haptic kinds, and this maps
 * them to sounds. Respects the silent switch and goes quiet in the background.
 */
export function useYardAudio(enabled: boolean): { onYardEvent: (kind: YardHapticKind) => void } {
  const bank = useRef<{ players: Map<YardSound, AudioPlayer>; active: boolean } | null>(null);
  const lastCooAt = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const current = {
      players: new Map<YardSound, AudioPlayer>(),
      active: AppState.currentState === 'active' || AppState.currentState == null,
    };
    bank.current = current;
    void setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
      shouldPlayInBackground: false,
    }).catch(() => {});
    for (const sound of Object.keys(YARD_SOUND_ASSETS) as Array<YardSound>) {
      try {
        const player = createAudioPlayer(YARD_SOUND_ASSETS[sound]);
        player.volume = volumeForSound(sound);
        current.players.set(sound, player);
      } catch {
        // A failed clip must never block the yard or the other clips.
      }
    }
    const subscription = AppState.addEventListener('change', (state) => {
      current.active = state === 'active';
      if (!current.active) for (const player of current.players.values()) player.pause();
    });
    return () => {
      bank.current = null;
      subscription.remove();
      for (const player of current.players.values()) player.release();
    };
  }, [enabled]);

  const onYardEvent = useCallback((kind: YardHapticKind) => {
    const current = bank.current;
    const sound = soundForYardEvent(kind);
    if (!current?.active || !sound) return;
    if (sound === 'coo') {
      const now = Date.now();
      if (now - lastCooAt.current < COO_MIN_GAP_MS) return;
      lastCooAt.current = now;
    }
    const player = current.players.get(sound);
    if (!player) return;
    if (__DEV__) console.log(`[yard-sound] ${sound}`);
    // Restart the clip so quick repeats replace it instead of stacking.
    void player
      .seekTo(0)
      .then(() => {
        if (bank.current === current && current.active) player.play();
      })
      .catch(() => {});
  }, []);

  return { onYardEvent };
}
