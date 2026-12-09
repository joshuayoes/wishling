/**
 * Device-tilt look-around target, pushed in from native (see PipStageDom's `setTilt`).
 * Module state, like yardBridge: each WebView has its own JS context, so setup's stage
 * and the pet stage never share it.
 */
let azimuthTarget = 0;
let polarTarget = 0;

export function setTiltTarget(azimuth: number, polar: number): void {
  azimuthTarget = Number.isFinite(azimuth) ? azimuth : 0;
  polarTarget = Number.isFinite(polar) ? polar : 0;
}

export function getTiltTarget(): { azimuth: number; polar: number } {
  return { azimuth: azimuthTarget, polar: polarTarget };
}
