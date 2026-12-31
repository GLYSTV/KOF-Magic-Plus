// F73–78: visual/audio identities only. Never used to calculate combat.
import type { Element } from "./elements";
export type MotionStyle = "agile" | "balanced" | "heavy" | "mystic" | "blade";
type Identity = { element:Element; motion:MotionStyle };
const profiles:Record<string,Identity> = {
  f1:{element:"rayo",motion:"blade"}, f2:{element:"metal",motion:"heavy"},
  f3:{element:"hojas",motion:"agile"}, f4:{element:"sombra",motion:"mystic"},
  f5:{element:"fuego",motion:"mystic"}, f6:{element:"viento",motion:"agile"},
  f8:{element:"hojas",motion:"heavy"}, f9:{element:"fuego",motion:"blade"},
  f11:{element:"sombra",motion:"agile"}, f12:{element:"metal",motion:"blade"},
  f13:{element:"hielo",motion:"mystic"}, f14:{element:"fuego",motion:"balanced"},
  f15:{element:"hojas",motion:"agile"}, f16:{element:"luz",motion:"blade"},
  f17:{element:"rayo",motion:"agile"}, f18:{element:"luz",motion:"heavy"},
  f19:{element:"arcano",motion:"mystic"}, f20:{element:"rayo",motion:"heavy"},
  f21:{element:"sombra",motion:"blade"}, f22:{element:"viento",motion:"agile"},
  f23:{element:"metal",motion:"blade"}, f24:{element:"viento",motion:"balanced"},
  f25:{element:"arcano",motion:"heavy"}, f26:{element:"luz",motion:"mystic"},
  f30:{element:"luz",motion:"heavy"}, f31:{element:"arcano",motion:"mystic"},
  abaddon:{element:"sombra",motion:"heavy"}, abaddon_ascendido:{element:"arcano",motion:"heavy"},
  senor_abismo:{element:"hojas",motion:"heavy"},
};
export function presentationOf(id:string):Identity {
  return profiles[id]??{element:"metal",motion:"balanced"};
}
export function isRosterArtId(id:string):boolean { return Object.prototype.hasOwnProperty.call(profiles,id)&&id!=="f1"&&id!=="f2"&&!id.startsWith("abaddon")&&id!=="senor_abismo"; }
export const ELEMENT_COLORS:Record<Element,{edge:string;core:string;rim:[number,number,number];shadow:[number,number,number]}> = {
  fuego:{edge:"#ea7236",core:"#ffe0a0",rim:[255,186,119],shadow:[10,3,6]},
  hielo:{edge:"#49bfdc",core:"#e7fcff",rim:[152,232,255],shadow:[1,6,13]},
  rayo:{edge:"#6e9eff",core:"#ebf5ff",rim:[173,212,255],shadow:[3,4,14]},
  sombra:{edge:"#a478d5",core:"#e9d5ff",rim:[200,170,244],shadow:[7,2,13]},
  hojas:{edge:"#46b77a",core:"#e4ffd2",rim:[173,244,179],shadow:[0,8,8]},
  luz:{edge:"#daa147",core:"#fff4cf",rim:[255,224,152],shadow:[6,4,9]},
  viento:{edge:"#53bac8",core:"#ebffff",rim:[168,237,240],shadow:[2,6,10]},
  metal:{edge:"#94afcb",core:"#f3f7fc",rim:[213,229,247],shadow:[3,5,11]},
  arcano:{edge:"#ab78e8",core:"#f5dcff",rim:[225,177,255],shadow:[8,2,13]},
};
export const MOTION_STYLE:Record<MotionStyle,{cadence:number;lean:number;recovery:number;stride:number}> = {
  agile:{cadence:1.18,lean:1.12,recovery:.86,stride:42},
  balanced:{cadence:1,lean:1,recovery:1,stride:46},
  heavy:{cadence:.84,lean:.76,recovery:1.3,stride:59},
  mystic:{cadence:.92,lean:.72,recovery:1.12,stride:48},
  blade:{cadence:1.05,lean:1.15,recovery:.96,stride:50},
};
export function motionProfile(id:string){return MOTION_STYLE[presentationOf(id).motion];}
