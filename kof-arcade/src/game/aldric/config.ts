import type { CharacterDef } from "../characters";
import { POWER_STOCK, DESPERATION_COST } from "../types";

export const ALDRIC_ID = "f1";
export const ALDRIC_MOVES = {dragon:"aldric-ultima-tormenta", swords:"aldric-juicio-celestial"} as const;
// Fase 89: 20 contactos REALES en total, incluida la captura y el remate.
const RISE_HITS=12;
const FALL_HITS=8;
export const DRAGON_COUNTS={rise:RISE_HITS,fall:FALL_HITS,total:RISE_HITS+FALL_HITS} as const;
export const isAldricPower = (id?:string) => id===ALDRIC_MOVES.dragon || id===ALDRIC_MOVES.swords;
export function applyAldric(c: CharacterDef): CharacterDef {
  if(c.id!==ALDRIC_ID)return c;
  return {...c,
    super:{...c.super,id:ALDRIC_MOVES.swords,name:"Corona de Espadas",button:"super",stance:"stand",kind:"projectile",
      cost:POWER_STOCK,startup:.42,active:.18,recovery:.56,hits:1,box:undefined,launch:undefined,knockdown:true,knockback:130,level:undefined,unblockable:false,
      projectile:{speed:530,y:87,w:115,h:112,life:2.1,core:"#e9fdff",glow:"#26a8ff",shape:"aldricSwords"}},
    desperation:{...c.desperation,id:ALDRIC_MOVES.dragon,name:"Dragón de la Última Tormenta",hiddenName:"Dragón del Juicio Real",button:"super",stance:"stand",kind:"projectile",
      cost:DESPERATION_COST,startup:.51,active:.18,recovery:.68,hits:1,box:undefined,launch:undefined,knockdown:true,knockback:125,level:undefined,unblockable:false,
      projectile:{speed:490,y:89,w:96,h:108,life:2.3,core:"#ffffff",glow:"#299dff",shape:"aldricDragon"}}
  };
}
