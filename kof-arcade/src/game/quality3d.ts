export type Render3DMode = 'off' | 'low' | 'high';

export interface Quality3DProfile {
  mode: Render3DMode;
  shadows: boolean;
  pixelRatio: number;
  debrisEnabled: boolean;
}

const STORAGE_KEY = 'kof_3d_mode';

export function getSaved3DMode(): Render3DMode {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'off' || val === 'low' || val === 'high') return val;
  } catch {
    // ignore storage errors
  }
  return 'high';
}

export function save3DMode(mode: Render3DMode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function get3DProfile(mode: Render3DMode): Quality3DProfile {
  if (mode === 'off') {
    return { mode, shadows: false, pixelRatio: 1, debrisEnabled: false };
  }
  if (mode === 'low') {
    return { mode, shadows: false, pixelRatio: 1, debrisEnabled: false };
  }
  return {
    mode,
    shadows: true,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    debrisEnabled: true,
  };
}
