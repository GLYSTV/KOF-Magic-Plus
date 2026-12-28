/** Ajustes de los controles táctiles, guardados en este teléfono. */
export interface ControlsLayout {
  joyScale: number;
  padScale: number;
  opacity: number;
  joyX: number;
  joyY: number;
  padX: number;
  padY: number;
}

export const DEFAULT_LAYOUT: ControlsLayout = { joyScale: 1, padScale: 1, opacity: 1, joyX: 0, joyY: 0, padX: 0, padY: 0 };
const KEY = "mba-controles-f53";

export function loadLayout(): ControlsLayout {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<ControlsLayout>;
    const out = { ...DEFAULT_LAYOUT };
    for (const k of Object.keys(out) as Array<keyof ControlsLayout>) {
      const v = saved[k];
      if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    }
    return out;
  } catch {
    return { ...DEFAULT_LAYOUT };
  }
}

export function saveLayout(layout: ControlsLayout) {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    // Sin almacenamiento: el ajuste dura hasta cerrar la app.
  }
}
