import type { Action } from "./types";

type Bindings = Record<Action, string[]>;

// Jugador 1: A = J, B = K, C = U, D = I, H = agarre, E = parada perfecta
export const P1_KEYS: Bindings = {
  left: ["KeyA"],
  right: ["KeyD"],
  up: ["KeyW"],
  down: ["KeyS"],
  a: ["KeyJ"],
  b: ["KeyK"],
  c: ["KeyU"],
  d: ["KeyI"],
  s1: ["KeyL"],
  s2: ["KeyM"],
  s3: ["KeyN"],
  s4: ["KeyV"],
  s5: ["KeyZ"],
  s6: ["KeyX"],
  d1: ["KeyO"],
  d2: ["KeyG"],
  d3: ["KeyB"],
  d4: ["KeyY"],
  sup: ["KeyF"],
  trans: ["Space"],
  taunt: ["KeyC"],
  grab: ["KeyH"],
  evade: ["KeyQ"],
  parry: ["KeyE"],
  assist: ["KeyR"],
  team: ["KeyT"],
};

export const P2_KEYS: Bindings = {
  left: ["ArrowLeft"],
  right: ["ArrowRight"],
  up: ["ArrowUp"],
  down: ["ArrowDown"],
  a: ["Numpad1", "Digit1"],
  b: ["Numpad2", "Digit2"],
  c: ["Numpad4", "Digit4"],
  d: ["Numpad5", "Digit5"],
  s1: ["Numpad6", "Digit6"],
  s2: ["Numpad7", "Digit7"],
  s3: ["Numpad8", "Digit8"],
  s4: ["NumpadAdd"],
  s5: ["BracketLeft"],
  s6: ["BracketRight"],
  d1: ["NumpadSubtract"],
  d2: ["NumpadDivide"],
  d3: ["Backslash"],
  d4: ["Equal"],
  sup: ["Numpad0", "Digit0"],
  trans: ["ShiftRight"],
  taunt: ["Backquote"],
  grab: ["Numpad3", "Digit3"],
  evade: ["Numpad9", "Digit9"],
  parry: ["NumpadDecimal"],
  assist: ["NumpadEnter"],
  team: ["NumpadMultiply"],
};

const GAME_CODES = new Set<string>([
  ...Object.values(P1_KEYS).flat(),
  ...Object.values(P2_KEYS).flat(),
  "Space",
]);

/** Lo único que el motor de combate necesita saber de los controles. */
export type InputSource = Pick<InputManager, "poll" | "isHeld" | "wasPressed" | "consumePresses">;

export class InputManager {
  private held = new Set<string>();
  private pressed = new Set<string>();
  private touchHeld = new Set<Action>();
  private touchPressed = new Set<Action>();

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLElement && (e.target.matches("input, select, textarea, button, [contenteditable=true]")) && (e.code === "Space" || e.code.startsWith("Arrow") || e.target.matches("input, select, textarea, [contenteditable=true]"))) return;
    if (GAME_CODES.has(e.code)) e.preventDefault();
    if (!this.held.has(e.code)) this.pressed.add(e.code);
    this.held.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };

  private onBlur = () => {
    this.held.clear();
    this.touchHeld.clear();
    this.pressed.clear();
    this.touchPressed.clear();
    this.padHeld.forEach(s=>s.clear());
    this.padPressed.forEach(s=>s.clear());
  };

  private onVisibility = () => { if (document.hidden) this.onBlur(); };

  attach() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  detach() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.held.clear();
    this.pressed.clear();
    this.touchHeld.clear();
    this.touchPressed.clear();
  }

  private padHeld: Array<Set<Action>> = [new Set(), new Set()];
  private padPressed: Array<Set<Action>> = [new Set(), new Set()];

  /** Mando (disposición estándar): A B C D, LB = transformación, RB = súper. */
  poll() {
    const pads = globalThis.navigator?.getGamepads?.() ?? [];
    for (const p of [0, 1] as const) {
      const pad = pads[p];
      const now = new Set<Action>();
      if (pad) {
        const map: Array<[number, Action]> = [[0, "a"], [1, "b"], [2, "c"], [3, "d"], [4, "trans"], [5, "sup"], [6, "evade"], [7, "parry"], [8, "assist"], [9, "team"], [10, "grab"], [11, "s1"], [12, "up"], [13, "down"], [14, "left"], [15, "right"]];
        for (const [i, a] of map) if (pad.buttons[i]?.pressed) now.add(a);
        if (pad.axes[0] < -0.5) now.add("left");
        if (pad.axes[0] > 0.5) now.add("right");
        if (pad.axes[1] < -0.5) now.add("up");
        if (pad.axes[1] > 0.5) now.add("down");
      }
      for (const a of now) if (!this.padHeld[p].has(a)) this.padPressed[p].add(a);
      this.padHeld[p] = now;
    }
  }

  /** Called from on-screen (touch) buttons. Touch controls always drive player 1. */
  setTouch(action: Action, down: boolean) {
    if (down) {
      if (!this.touchHeld.has(action)) this.touchPressed.add(action);
      this.touchHeld.add(action);
    } else {
      this.touchHeld.delete(action);
    }
  }

  isHeld(player: 0 | 1, action: Action): boolean {
    const codes = player === 0 ? P1_KEYS[action] : P2_KEYS[action];
    if (codes.some((c) => this.held.has(c)) || this.padHeld[player].has(action)) return true;
    return player === 0 && this.touchHeld.has(action);
  }

  wasPressed(player: 0 | 1, action: Action): boolean {
    const codes = player === 0 ? P1_KEYS[action] : P2_KEYS[action];
    if (codes.some((c) => this.pressed.has(c)) || this.padPressed[player].has(action)) return true;
    return player === 0 && this.touchPressed.has(action);
  }

  /** Clears edge-triggered presses after a simulation step. */
  consumePresses() {
    this.pressed.clear();
    this.touchPressed.clear();
    this.padPressed.forEach((s) => s.clear());
  }
}
