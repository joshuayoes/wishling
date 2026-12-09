export interface OrbitControllerState {
  targetAzimuth: number;
  targetPolar: number;
  targetZoom: number;
  currentAzimuth: number;
  currentPolar: number;
  currentZoom: number;
  isDragging: boolean;
  hasInteracted: boolean;
}

export const DEFAULT_ORBIT = {
  azimuth: 0.08,
  polar: 1.04,
  zoom: 1.0,
  minPolar: 0.36,
  maxPolar: 1.38,
  minZoom: 0.65,
  maxZoom: 1.55,
} as const;

export function createInitialOrbitState(): OrbitControllerState {
  return {
    targetAzimuth: DEFAULT_ORBIT.azimuth,
    targetPolar: DEFAULT_ORBIT.polar,
    targetZoom: DEFAULT_ORBIT.zoom,
    currentAzimuth: DEFAULT_ORBIT.azimuth,
    currentPolar: DEFAULT_ORBIT.polar,
    currentZoom: DEFAULT_ORBIT.zoom,
    isDragging: false,
    hasInteracted: false,
  };
}

export function resetOrbitTarget(state: OrbitControllerState): void {
  state.targetAzimuth = DEFAULT_ORBIT.azimuth;
  state.targetPolar = DEFAULT_ORBIT.polar;
  state.targetZoom = DEFAULT_ORBIT.zoom;
}
