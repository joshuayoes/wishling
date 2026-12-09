import type { SceneCameraMode } from '@/scene/pipCondition';

/**
 * A one-shot camera hand-off between two Pip stages. Setup's yard and the pet screen's yard are
 * separate WebViews, so when the hatch hands over to the pet screen, setup leaves a note here and
 * the next stage to mount opens on the same close-up shot before easing out to its own view.
 */
type PendingIntro = { mode: SceneCameraMode; at: number };

/** A note older than this is stale (the user wandered off mid-setup), so it's ignored. */
const HANDOFF_TTL_MS = 5 * 60 * 1000;

let pending: PendingIntro | null = null;

/** Called by setup when the egg hatches: the next stage should open on the close-up. */
export function handOffCameraShot(mode: SceneCameraMode = 'closeup'): void {
  pending = { mode, at: Date.now() };
}

/** The shot the next stage should open on, if any. Doesn't clear it (see `clearCameraHandoff`). */
export function peekCameraHandoff(): SceneCameraMode | undefined {
  if (!pending) return undefined;
  if (Date.now() - pending.at > HANDOFF_TTL_MS) {
    pending = null;
    return undefined;
  }
  return pending.mode;
}

/** Called once a stage has picked the hand-off up (from an effect, so StrictMode can't eat it). */
export function clearCameraHandoff(): void {
  pending = null;
}
