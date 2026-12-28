import type { CharacterDef, MoveDef, Dir } from "../characters";
import { DESPERATION_COST, POWER_STOCK } from "../types";

export const BROM_ID = "f2";
export const BROM_MOVES = {
  abyss: "brom-puno-abismo",
  rupture: "brom-ruptura-infernal",
  rush: "brom-embestida-tirano",
  orb: "brom-esfera-condenacion",
  super: "brom-colera-carmesi",
  ultimate: "brom-juicio-emperador",
  eclipse: "brom-eclipse-carmesi",
  dominion:"brom-dominio-abismo",
  descent:"brom-descenso-carmesi",
  charge:"brom-muro-carmesi",
} as const;
export const BROM_TRANSFORMATION = "Emperador del Abismo";
export const BROM_DEFENSES = ["Armadura del Infierno", "Contraataque Imperial", "Escape del Abismo"] as const;
export const BROM_RUPTURE_RANGE = 310;
export const BROM_ECLIPSE_RANGE = 420;
const QCF: Dir[] = ["D","DF","F"];
const QCB: Dir[] = ["D","DB","B"];
const DP: Dir[] = ["F","D","DF"];
const DOUBLE_QCF: Dir[] = ["D","DF","F","D","DF","F"];
const DOUBLE_QCB: Dir[] = ["D","DB","B","D","DB","B"];
const red = "#ff3159", purple = "#c326ff";
const fistPose: MoveDef["pose"] = { windup: { fArm: [2.6,2.9], lean: -0.14 }, hit: { fArm:[1.8,2], lean: 0.36 } };

const strike = (base: MoveDef, overrides: Partial<MoveDef>): MoveDef => ({
  ...base, kind: "strike", projectile: undefined, hits: undefined, grab: false,
  unblockable: false, invuln: false, launch: undefined, rise: undefined, lunge: undefined,
  knockdown: false, level: undefined, charge:false, ...overrides
});
const projectile = (base:MoveDef, overrides:Partial<MoveDef>):MoveDef => ({
  ...base, kind:"projectile", box:undefined, hits:undefined, grab:false, unblockable:false,
  invuln:false, launch:undefined, rise:undefined, lunge:undefined, knockdown:false,
  level:undefined, charge:false, ...overrides
});

/**
 * Aplicar DESPUÉS de los estilos/especificaciones generales: la ficha de f2
 * conserva su ID y selección, pero no hereda las técnicas genéricas.
 * El balance por porcentajes de damage.ts sigue siendo la autoridad.
 */
export function applyBrom(c: CharacterDef): CharacterDef {
  if (c.id !== BROM_ID) return c;
  const [a,b,k,d,punch,kick] = c.specials;
  const specials: MoveDef[] = [
    strike(a,{ id:BROM_MOVES.abyss,name:"Puño del Abismo",button:"punch",stance:"stand",motion:QCF,
      cost:0,startup:.26,active:.15,recovery:.42,damage:17,hitstun:.40,blockstun:.24,knockback:155,energy:12,
      box:{xo:8,yt:108,w:104,h:89},neutralizeProjectiles:true,pose:fistPose }),
    projectile(b,{ id:BROM_MOVES.rupture,name:"Ruptura Infernal",button:"punch",stance:"stand",motion:DP,
      cost:0,startup:.48,active:.15,recovery:.48,damage:16,hitstun:.40,blockstun:.24,knockback:85,energy:10,
      projectile:{speed:0,y:22,w:88,h:44,core:"#ffd1e0",glow:purple,shape:"quake",life:.17},
      launch:-350,knockdown:true,level:"low",pose:{windup:{lean:-.2,fArm:[2.8,3.1]},hit:{lean:.4,fArm:[1.6,1.8]}} }),
    strike(k,{id:BROM_MOVES.rush,name:"Embestida del Tirano",button:"kick",stance:"stand",motion:QCB,
      cost:0,startup:.16,active:.30,recovery:.43,damage:15,hitstun:.40,blockstun:.23,knockback:165,energy:10,
      box:{xo:5,yt:118,w:94,h:100},lunge:560,pose:{windup:{lean:-.2},hit:{lean:.5,fArm:[1.7,2]}} }),
    projectile(d,{id:BROM_MOVES.orb,name:"Esfera de Condenación",button:"kick",stance:"stand",motion:QCF,
      cost:POWER_STOCK,startup:.40,active:.08,recovery:.48,damage:24,hitstun:.40,blockstun:.22,knockback:240,energy:0,
      projectile:{speed:405,y:76,w:76,h:64,core:"#ffd1e0",glow:purple,shape:"bigorb",life:2.05},knockdown:true,pose:fistPose }),
    strike(punch,{name:"Furia de los Nudillos",motion:QCB,startup:.22,active:.34,recovery:.38,damage:10,hits:3,
      lunge:110,knockback:54,hitstun:.28,box:{xo:4,yt:116,w:82,h:74},pose:fistPose}),
    strike(kick,{name:"Rodilla del Emperador",motion:DP,startup:.19,active:.19,recovery:.43,damage:16,
      launch:-350,knockdown:true,box:{xo:5,yt:145,w:76,h:116},pose:{windup:{fLeg:[.8,.3]},hit:{fLeg:[1.4,1.8],lean:.32}}}),
  ];
  const superMove = projectile(c.super,{
    id:BROM_MOVES.super,name:"Cólera Carmesí",button:"super",motion:DOUBLE_QCF,window:.9,cost:POWER_STOCK,
    startup:.42,active:.08,recovery:.72,damage:46,hitstun:.48,blockstun:.27,knockback:290,energy:0,knockdown:true,
    projectile:{speed:470,y:70,w:106,h:80,core:"#fff0f7",glow:red,shape:"bigorb",life:2.1},pose:fistPose
  });
  const ultimateMove = strike(c.desperation,{
    id:BROM_MOVES.ultimate,name:"Juicio del Emperador",button:"super",motion:DOUBLE_QCB,window:1,
    hiddenName:"Apocalipsis Carmesí",cost:DESPERATION_COST,startup:.44,active:.27,recovery:.78,damage:60,hits:26,hitstun:.65,blockstun:.35,
    knockback:90,energy:0,box:{xo:4,yt:128,w:165,h:120},lunge:290,pose:fistPose
  });
  return {
    ...c,title:"Emperador de la destrucción",blurb:"Presión pesada, electricidad carmesí y energía del abismo.",
    weapon:"none",cape:true,head:"headband",palette:{...c.palette,hair:"#e8e8f2",eye:"#ff304f",glow:red,main:"#9d102a",second:"#470b24",cape:"#a30d34"},
    normals:{
      ...c.normals,
      jab:{name:"Puño del Tirano",startup:.095,active:.07,recovery:.19,knockback:95,energy:6,box:{xo:12,yt:118,w:58,h:34}},
      hook:{name:"Garra Carmesí",startup:.15,active:.10,recovery:.26,knockback:128,energy:9,box:{xo:11,yt:126,w:72,h:65}},
      kick:{name:"Rodilla Imperial",startup:.14,active:.10,recovery:.24,knockback:100,energy:8,box:{xo:8,yt:106,w:55,h:67}},
      heavyKick:{name:"Patada del Exterminio",startup:.22,active:.12,recovery:.39,knockback:245,energy:11,knockdown:true,box:{xo:14,yt:124,w:92,h:49}},
      overhead:{name:"Garra Descendente",startup:.24,active:.10,recovery:.35},
      crouchJab:{name:"Golpe Bajo Imperial",startup:.095,recovery:.17},
      airPunch:{name:"Puño en Descenso",startup:.12,active:.15},
      airKick:{name:"Rodilla en Caída",startup:.12,active:.18},
    },
    defenses:[...BROM_DEFENSES], comboRoute:["jab","hook","kick",BROM_MOVES.rush],
    specials,super:superMove,desperation:ultimateMove,
    advanced:[
      // Súper independiente: la esfera cae en un punto fijo, marcado desde
      // el inicio. La detonación usa una sola caja de impacto escapable.
      projectile(c.super,{
        id:BROM_MOVES.eclipse,name:"Eclipse Carmesí",button:"super",motion:DOUBLE_QCF,window:1,
        cost:POWER_STOCK,startup:.92,active:.10,recovery:.60,damage:46,hitstun:.53,blockstun:.30,knockback:310,energy:0,
        projectile:{speed:0,y:62,w:128,h:124,core:"#fff0ba",glow:"#d52aff",shape:"eclipse",life:.10},
        launch:-420,knockdown:true,pose:{windup:{lean:-.12,fArm:[2.5,2.8]},hit:{lean:.20,fArm:[1.8,2]}}
      }),
      strike(a,{id:BROM_MOVES.dominion,name:"Dominio del Abismo",button:"punch",stance:"stand",motion:null,rotation:360,heavyOnly:true,
        cost:0,startup:.13,active:.12,recovery:.48,damage:16,hitstun:.42,blockstun:0,knockback:260,energy:10,grab:true,unblockable:true,knockdown:true,wallBounce:true,box:{xo:0,yt:120,w:77,h:112},pose:fistPose}),
      strike(k,{id:BROM_MOVES.descent,name:"Descenso Carmesí",button:"punch",stance:"air",motion:QCF,heavyOnly:true,
        cost:0,startup:.09,active:.19,recovery:.30,damage:14,hitstun:.39,blockstun:.22,knockback:200,energy:9,knockdown:true,lunge:250,level:"overhead",box:{xo:3,yt:100,w:105,h:120},pose:fistPose}),
      strike(a,{id:BROM_MOVES.charge,name:"Muro Carmesí",button:"punch",stance:"stand",motion:["B","F"],charge:true,heavyOnly:true,
        cost:0,startup:.18,active:.28,recovery:.36,damage:14,hitstun:.38,blockstun:.24,knockback:200,energy:10,armorHits:1,
        reflectProjectiles:true,counterWire:true,criticalOnCounter:true,box:{xo:4,yt:125,w:120,h:115},pose:fistPose})
    ]
  };
}
