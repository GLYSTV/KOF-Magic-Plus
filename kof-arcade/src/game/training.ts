import type { Fighter } from "./fighter";
import { noCommand, WIDTH, LEFT_WALL, RIGHT_WALL, type Command, type Action } from "./types";
import type { CharacterDef } from "./characters";

/** Behaviour is only enabled in local training, never in competitive matches. */
export type DummyMode = "idle" | "standGuard" | "lowGuard" | "reactive" | "counter";
export const DUMMY_MODES: readonly { id: DummyMode; label: string }[] = [
  { id: "idle", label: "Inmóvil" },
  { id: "standGuard", label: "Guardia alta" },
  { id: "lowGuard", label: "Guardia baja" },
  { id: "reactive", label: "Bloqueo por altura" },
  { id: "counter", label: "Contraataca" },
];
export function dummyCommand(mode: DummyMode, self: Fighter, player: Fighter, clock: number, dt: number): Command {
  const cmd = noCommand();
  const away = self.x >= player.x ? 1 : -1;
  if(mode === "standGuard" || mode === "lowGuard" || (mode === "reactive" && player.move)) {
    cmd.moveX = away;
    cmd.down = mode === "lowGuard" || (mode === "reactive" && player.move?.level === "low");
  } else if(mode === "counter" && !self.move && !self.stun && !self.blockStun && !self.downTimer) {
    const distance = Math.abs(self.x - player.x);
    if(distance > 78) cmd.moveX = away === 1 ? -1 : 1;
    else if(Math.floor(clock / .65) !== Math.floor((clock + dt) / .65)) cmd.a = true;
  }
  return cmd;
}
export type DrillRecord = { hits: number; damage: number };
export function loadDrillRecord(id: string): DrillRecord {
  try {
    const d = JSON.parse(localStorage.getItem("mba_drill_v1_" + id) ?? "{}");
    return { hits: Number.isFinite(d.hits) ? Math.max(0, Math.floor(d.hits)) : 0,
      damage: Number.isFinite(d.damage) ? Math.max(0, d.damage) : 0 };
  } catch { return { hits: 0, damage: 0 }; }
}
export function improveDrillRecord(old: DrillRecord, hits: number, damage: number): DrillRecord {
  return { hits: Math.max(old.hits, Number.isFinite(hits) ? Math.floor(hits) : 0),
    damage: Math.max(old.damage, Number.isFinite(damage) ? Math.round(damage * 10) / 10 : 0) };
}
export function saveDrillRecord(id: string, record: DrillRecord) {
  try { localStorage.setItem("mba_drill_v1_" + id, JSON.stringify(record)); } catch {}
}

/** These positions reset only a local practice session, never a real match. */
export const PRACTICE_POSITIONS = [
  { id:"classic",label:"Distancia inicial" },{ id:"close",label:"Cerca · centro" },
  { id:"rightCorner",label:"Rival · esquina derecha" },{ id:"leftCorner",label:"Rival · esquina izquierda" },
] as const;
export type PracticePosition = typeof PRACTICE_POSITIONS[number]["id"];
export function practiceSpawns(id:PracticePosition, charId:string):[number,number,1|-1] {
  if(id==="close")return [WIDTH/2-23.5,WIDTH/2+23.5,1];
  if(id==="rightCorner")return [RIGHT_WALL-30-47,RIGHT_WALL-30,1];
  if(id==="leftCorner")return [LEFT_WALL+30+47,LEFT_WALL+30,-1];
  return charId==="f2"?[WIDTH/2-55,WIDTH/2+55,1]:charId==="f1"?[WIDTH/2-120,WIDTH/2+120,1]:[LEFT_WALL+180,RIGHT_WALL-180,1];
}
export type ComboGuideDef = { name:string; ids:string[]; keys:string[]; finisher?:{name:string;input:string;action:Action} };
/** Only routes from the character's verified signature are advertised here. */
export function comboGuides(c:CharacterDef):ComboGuideDef[] {
  const sig=c.signature;
  if(!sig)return [];
  const slot=c.specials.findIndex(m=>m.id===sig.finisher?.id);
  const finisher=sig.finisher&&slot>=0?{name:sig.finisher.name,input:sig.finisher.input,action:("s"+(slot+1)) as Action}:undefined;
  return [
    {name:"Combo propio",ids:finisher?[...sig.ids,sig.finisher!.id]:sig.ids,keys:finisher?[...sig.keys,sig.finisher!.quick??"Remate"]:sig.keys,finisher},
    {name:"Aprender apertura",ids:sig.ids.slice(0,2),keys:sig.keys.slice(0,2)},
    {name:"Cadena de golpes",ids:sig.ids,keys:sig.keys},
  ];
}
export function comboGuideProgress(guide:ComboGuideDef, hits:readonly string[]):number {
  let i=0;while(i<guide.ids.length&&hits[i]===guide.ids[i])i++;return i;
}


/** Last resolved contact in local practice. No prediction from input or animation. */
export type PracticeResult = "hit"|"guard"|"break"|"parry"|"shield"|"riposte"|"armor"|"counter"|"low"|"overhead"|"grab";
export type PracticeFeedback = {side:0|1;move:string;result:PracticeResult};
export const PRACTICE_RESULT_LABEL:Record<PracticeResult,string> = {
  hit:"Conectó",guard:"Bloqueado",break:"Guardia rota",parry:"Defensa perfecta",shield:"Barrera",
  riposte:"Parada / represalia",armor:"Absorbido por armadura",counter:"Contragolpe",low:"Guardia alta vencida",
  overhead:"Guardia baja vencida",grab:"Agarre",
};
