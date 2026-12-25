/** Fichas de luchadores (tiempos en cuadros a 60 fps, vida y daño x10). Los súper no se tocan. */
import type { CharacterDef, MoveDef, ProjectileDef } from "./characters";

/** nombre, inicio, activo, recuperación, daño */
type N = [string, number, number, number, number];
/** nombre, tipo (g golpe, p proyectil, e embestida, a agarre, t teletransporte), alcance (1 corto, 2 medio, 3 largo, 4 pantalla), golpes, inicio, activo, recuperación, daño */
type S = [string, "g" | "p" | "e" | "a" | "t", 1 | 2 | 3 | 4, number, number, number, number, number];
interface Spec {
  hp: number;
  shape: ProjectileDef["shape"];
  /** Orden: LP, MP, HP, LK, barrido, patada aérea. */
  n: N[];
  s: S[];
}
const NORMAL_SLOTS = ["jab", "hook", "overhead", "kick", "sweep", "airKick"];

const SPECS: Record<string, Spec> = {
  "Rey Aldric": { hp: 1040, shape: "wave",
    n: [["Jab de guantelete",5,2,9,38],["Directo rápido",7,3,13,58],["Gancho estático",9,4,18,78],["Patada frontal",6,3,10,42],["Barrido bajo",8,3,16,54],["Patada con salto",7,5,12,62]],
    s: [["Corte Voltaico","g",2,2,9,5,20,108],["Lanza de Arco","p",4,1,17,6,29,96],["Carga de Farad","e",3,3,11,8,24,124],["Presa del Pararrayos","a",1,2,16,4,31,152]] },
  "Brom": { hp: 1220, shape: "quake",
    n: [["Codazo corto",6,3,10,44],["Puño cruzado",8,4,15,68],["Mazo al torso",11,5,22,94],["Patada de talón",7,3,12,48],["Pisotón sísmico",9,4,18,64],["Empujón de rodilla",9,5,15,74]],
    s: [["Demolición de Cráter","g",1,1,19,5,32,168],["Rueda de Hierro","e",3,4,15,12,30,154],["Tornillo de Cantera","a",1,2,14,4,34,178],["Onda de Canto Rodado","p",2,1,18,7,31,118]] },
  "Rey Oscuro": { hp: 1000, shape: "orb",
    n: [["Revés de niebla",6,2,11,32],["Golpe fantasma",8,3,15,52],["Garra de penumbra",10,4,20,74],["Patada de sombra",7,3,12,38],["Barrido de humo",9,4,17,50],["Patada espectral",8,5,14,64]],
    s: [["Paso del Ocaso","t",4,1,10,3,24,78],["Cuervo de Ceniza","p",3,3,12,7,23,108],["Cepo de Tinieblas","a",2,2,18,5,35,156],["Guadaña de Umbra","g",2,2,17,6,31,142]] },
  "Lyra": { hp: 980, shape: "fire",
    n: [["Destello de palma",6,2,11,34],["Jab incandescente",7,3,14,54],["Gancho de brasa",10,4,19,76],["Patada relámpago",7,3,12,40],["Barrido de carbón",9,4,17,52],["Patada con estela",8,5,14,66]],
    s: [["Cometa de Hogar","p",3,1,11,6,22,94],["Danza de Chispa","e",2,3,12,8,25,118],["Vórtice de Pavesa","g",1,4,18,8,32,152],["Núcleo de Brasero","a",1,2,17,4,34,162]] },
  "Ryn": { hp: 1030, shape: "kunai",
    n: [["Golpe de nudillos",5,2,9,36],["Directo de escarcha",7,3,13,56],["Palmada de cristal",9,4,18,76],["Patada gélida",6,3,11,42],["Barrido de escarcha",8,4,16,54],["Patada de hacha",8,5,13,66]],
    s: [["Aguja de Granizo","p",3,1,10,5,21,88],["Desliz de Glaciar","e",2,2,10,7,22,112],["Llave de Cero Absoluto","a",1,3,15,4,32,162],["Codo de Permafrost","g",1,2,15,5,28,134]] },
  "Titán Esmeralda": { hp: 1260, shape: "bigorb",
    n: [["Martillo de antebrazo",6,3,11,46],["Golpe de pecho",8,4,15,70],["Gancho tonel",12,5,23,98],["Patada de mula",7,3,12,50],["Pisotón coloso",9,4,19,66],["Rodillazo frontal",9,5,16,76]],
    s: [["Suplex de Jade","a",1,1,13,4,33,188],["Carga de Berilo","e",3,2,16,10,31,158],["Roca Viva","p",2,1,18,6,32,124],["Palma de Malaquita","g",1,1,9,4,19,114]] },
  "Maestra Carmesí": { hp: 960, shape: "kunai",
    n: [["Golpe de pomo",4,2,8,35],["Finta libre",6,3,12,55],["Golpe de guarda",9,4,17,75],["Estocada de pie",6,3,10,40],["Finta de talón",7,3,15,52],["Patada de esgrima",7,5,12,60]],
    s: [["Estocada de Rubí","e",2,2,8,5,18,106],["Vuelo de Esgrima","t",1,1,9,3,19,74],["Desarme de Granate","a",1,2,12,4,26,138],["Lluvia de Floretes","p",3,4,16,9,28,124]] },
  "Sombra Letal": { hp: 940, shape: "kunai",
    n: [["Codo invertido",4,2,8,34],["Talón de mano",6,3,12,54],["Golpe de nuca",9,4,18,74],["Patada tijera",6,3,10,40],["Barrido de talón",7,3,15,52],["Patada de rebote",7,5,12,62]],
    s: [["Abanico de Kunai","p",3,3,10,6,19,98],["Humo Evanescente","t",2,1,9,3,20,72],["Estrangulamiento","a",1,3,14,4,29,146],["Tajo de Emboscada","g",1,2,8,5,18,104]] },
  "Samurai Hideo": { hp: 1020, shape: "wave",
    n: [["Golpe de tsuba",5,2,9,38],["Codazo de guardia",7,3,13,60],["Empujón de hombro",10,4,19,82],["Patada seca",6,3,11,42],["Barrido de tatami",8,3,16,56],["Patada de giro",8,5,14,68]],
    s: [["Media Luna de Acero","p",4,1,11,6,22,98],["Desenvaine Relámpago","e",3,2,10,7,22,122],["Llave de Tsuka","a",1,2,15,4,31,158],["Ciclón de Hoja","g",1,4,17,8,30,164]] },
  "Reina del Hielo": { hp: 990, shape: "kunai",
    n: [["Toque de carámbano",6,2,11,33],["Cetro helado",8,3,15,53],["Revés de ventisca",10,4,20,75],["Patada de cristal",7,3,12,39],["Barrido largo",9,4,18,51],["Patada de corona",8,5,14,65]],
    s: [["Lanza de Bóreas","p",4,1,16,7,28,116],["Prisión de Témpano","a",2,2,19,5,36,164],["Trono de Escarcha","g",1,3,18,7,33,150],["Espejismo de Nieve","t",3,1,11,3,25,76]] },
  "Ícaro Fénix": { hp: 1020, shape: "fire",
    n: [["Ala de brasas",5,2,9,37],["Pluma ardiente",7,3,13,57],["Puño solar",9,4,18,79],["Patada de llama",6,3,11,41],["Barrido de ceniza",8,4,16,55],["Patada picada",8,5,13,67]],
    s: [["Vuelo de Ascua","e",4,3,11,9,24,128],["Meteorito de Pluma","p",3,2,16,7,28,114],["Renacer de Pira","t",2,1,10,3,22,80],["Garra de Fénix","a",1,3,16,4,32,166]] },
  "Arquero Verde": { hp: 970, shape: "kunai",
    n: [["Golpe de astil",6,2,11,33],["Empujón de arco",8,3,15,53],["Culatazo del bosque",10,4,20,74],["Patada de rama",7,3,12,39],["Barrido de liana",9,4,17,51],["Patada de copa",8,5,14,64]],
    s: [["Saeta de Esmeralda","p",4,1,11,6,21,96],["Salto de Follaje","t",2,1,10,3,23,74],["Trampa de Enredadera","a",2,2,18,5,35,154],["Lluvia de Carcaj","g",3,4,17,8,31,144]] },
  "Nayra": { hp: 960, shape: "orb",
    n: [["Toque de hilo áureo",6,2,11,32],["Golpe de huso",8,3,15,52],["Revés de fibra",10,4,20,74],["Patada de urdimbre",7,3,12,38],["Barrido de telar",9,4,17,50],["Patada de lanzadera",8,5,14,64]],
    s: [["Aguja de Fotón","p",3,2,11,6,21,94],["Red de Luminiscencia","a",2,3,18,5,35,152],["Trama de Reflejo","t",2,1,10,3,22,72],["Cosecha de Destello","g",1,3,17,7,31,140]] },
  "Vel": { hp: 950, shape: "wave",
    n: [["Jab de ráfaga",4,2,8,35],["Directo de corriente",6,3,12,55],["Gancho vendaval",9,4,17,75],["Patada brisa",6,3,10,40],["Barrido céfiro",7,3,15,52],["Patada ciclón",7,5,12,62]],
    s: [["Cuchilla de Cizalla","p",3,2,10,6,20,96],["Paso de Corriente","t",2,1,9,3,20,74],["Torbellino de Mano","a",1,3,14,4,30,148],["Embate de Ráfaga","e",3,3,9,7,20,116]] },
  "Arcángel Celestial": { hp: 1030, shape: "kunai",
    n: [["Toque de aureola",6,2,11,35],["Ala sagrada",8,3,15,56],["Mandoble solar",10,4,20,80],["Patada querubín",7,3,12,41],["Barrido serafín",9,4,17,54],["Descenso celestial",8,5,14,68]],
    s: [["Lanza de Zenit","p",4,2,12,7,22,112],["Ascensión de Gloria","e",2,3,15,8,28,146],["Traspaso de Nimbo","t",3,1,10,3,24,78],["Yugo de Redención","a",1,3,18,5,35,166]] },
  "Cyra": { hp: 1010, shape: "orb",
    n: [["Descarga de nudillos",5,2,9,37],["Golpe de servo",7,3,13,57],["Martillo capacitor",9,4,18,78],["Patada impulso",6,3,10,41],["Barrido láser",8,3,16,54],["Patada propulsora",7,5,12,64]],
    s: [["Cañón de Frecuencia","p",4,2,11,6,22,102],["Salto de Fase","t",2,1,10,3,22,76],["Pinza Magnética","a",1,2,16,4,32,156],["Ariete de Voltios","e",3,3,11,8,24,124]] },
  "Caballero de la Luz": { hp: 1140, shape: "bigorb",
    n: [["Golpe de empuñadura",6,2,10,40],["Embate de broquel",8,3,14,62],["Tajo consagrado",11,4,21,88],["Patada cruzada",7,3,11,44],["Barrido bastión",9,4,18,58],["Golpe de yelmo",9,5,15,70]],
    s: [["Faro de Verdad","p",3,2,15,7,26,112],["Marcha de Égida","e",3,3,14,10,28,148],["Juramento de Hierro","a",1,2,15,4,33,170],["Martillo de Alba","g",1,2,16,6,29,152]] },
  "Hechicera Divina": { hp: 950, shape: "orb",
    n: [["Chispazo de báculo",6,2,11,32],["Onda rúnica",8,3,15,52],["Cetro cometa",10,4,20,74],["Patada glifo",7,3,12,38],["Barrido astral",9,4,17,50],["Caída estelar",8,5,14,64]],
    s: [["Orbe de Constelación","p",4,3,12,8,23,110],["Desplazamiento Arcano","t",4,1,10,3,24,76],["Atadura de Éter","a",2,3,18,5,35,154],["Fulgor de Cenit","g",3,2,17,7,31,144]] },
  "Dios del Trueno": { hp: 1160, shape: "wave",
    n: [["Chispa de nudillos",6,2,10,42],["Martillo de arco",8,3,14,64],["Trueno de hombro",11,4,21,92],["Patada descarga",7,3,11,46],["Barrido voltaje",9,4,18,60],["Rayo descendente",9,5,15,72]],
    s: [["Lanza de Tempestad","p",4,2,13,7,24,118],["Embestida de Rayo","e",3,3,12,9,26,144],["Agarre de Pararrayos","a",1,3,15,4,33,174],["Yunque de Tronada","g",1,2,17,6,30,160]] },
  "Asesino Sombrío": { hp: 940, shape: "kunai",
    n: [["Empuñadura oculta",4,2,8,34],["Codo de noche",6,3,12,54],["Revés de sombra",9,4,18,74],["Patada aguja",6,3,10,40],["Barrido umbral",7,3,15,52],["Salto de cuchilla",7,5,12,62]],
    s: [["Lanza de Estiletes","p",3,3,10,6,19,98],["Salto de Eclipse","t",2,1,9,3,20,72],["Llave de Vacío","a",1,3,14,4,29,146],["Corte de Ocaso","g",1,2,8,5,18,104]] },
  "Kunoichi Serena": { hp: 960, shape: "kunai",
    n: [["Palma de marea",5,2,9,35],["Jab corriente",7,3,13,55],["Golpe de ola",9,4,18,75],["Patada de rocío",6,3,11,41],["Barrido de marea",8,3,15,53],["Patada cascada",7,5,12,63]],
    s: [["Shuriken de Bruma","p",3,3,10,6,20,100],["Desplazamiento Espejo","t",2,1,9,3,21,74],["Nudo de Corriente","a",1,2,15,4,30,150],["Embate de Marejada","e",2,3,10,7,22,118]] },
  "Espadachín Valiente": { hp: 1050, shape: "wave",
    n: [["Guardia alta",5,2,9,39],["Tajo cruzado",7,3,13,61],["Golpe mandoble",10,4,19,84],["Patada de avance",6,3,11,43],["Barrido de filo",8,3,16,57],["Estocada en caída",8,5,14,69]],
    s: [["Onda de Acero Puro","p",4,1,11,6,22,100],["Carga de Valor","e",3,2,10,7,22,124],["Llave de Guarnición","a",1,2,15,4,31,160],["Torbellino de Hoja Real","g",1,4,17,8,30,166]] },
  "Torbellino": { hp: 1000, shape: "wave",
    n: [["Palma corriente",5,2,9,36],["Codazo remolino",7,3,13,56],["Gancho tifón",10,4,19,80],["Patada de viento",6,3,11,41],["Barrido monzón",8,4,16,54],["Patada ciclón",8,5,13,66]],
    s: [["Cuchilla de Huracán","p",3,2,11,6,21,100],["Embestida de Espiral","e",3,3,10,8,22,124],["Agarre de Vórtice","a",1,3,15,4,31,156],["Salto de Corriente","t",2,1,9,3,21,75]] },
  "Guerrero Cósmico": { hp: 1120, shape: "bigorb",
    n: [["Pulso estelar",6,2,10,41],["Golpe de órbita",8,3,14,63],["Impacto supernova",11,4,21,90],["Patada meteoro",7,3,11,45],["Barrido singular",9,4,18,59],["Caída de asteroide",9,5,15,71]],
    s: [["Rayo de Quásar","p",4,2,12,7,23,116],["Carga de Cometa","e",4,3,14,10,27,148],["Pozo de Gravedad","a",2,3,17,5,34,172],["Salto Hiperespacial","t",3,1,10,3,23,78]] },
  "Ángel de Luz": { hp: 1010, shape: "kunai",
    n: [["Destello de pluma",6,2,11,34],["Golpe de hálito",8,3,15,55],["Tajo del alba",10,4,20,78],["Patada rayo",7,3,12,40],["Barrido aurora",9,4,17,53],["Picada radiante",8,5,14,66]],
    s: [["Saeta de Prismas","p",4,2,12,7,22,108],["Vuelo de Claridad","t",3,1,10,3,23,76],["Embate de Halo","e",2,3,13,8,26,136],["Atadura de Esplendor","a",1,3,17,5,34,162]] },
  "Rey Dorado": { hp: 1150, shape: "bigorb",
    n: [["Golpe de anillo",6,2,10,41],["Embate de cetro",8,3,14,63],["Mandoble corona",11,4,21,90],["Patada del trono",7,3,11,45],["Barrido de cetro",9,4,18,59],["Descenso áureo",9,5,15,71]],
    s: [["Lanza de Lingote","p",4,2,14,7,25,116],["Marcha de Monarca","e",3,3,14,10,28,150],["Cetro de Vasallaje","a",1,2,16,4,33,172],["Decreto de Yunque","g",1,2,17,6,30,158]] },
  "Abaddón": { hp: 1700, shape: "bigorb",
    n: [["Golpe de fosa",9,4,18,47],["Directo de sima",11,5,21,64],["Gancho precipicio",14,6,26,83],["Pisotón del abismo",10,4,19,50],["Barrido de grieta",12,5,24,61],["Patada de sima",13,6,22,71]],
    s: [["Vorágine de Ocaso","a",2,4,22,7,42,172],["Marea de Vacío","p",4,3,20,12,38,137],["Fisura del Tártaro","e",3,3,18,11,36,146],["Grieta de Leviatán","g",1,2,19,8,35,131]] },
};

const f = (frames: number) => frames / 60;

function special(base: MoveDef, [name, type, range, hits, startup, active, recovery, damage]: S, spec: Spec, glow: string): MoveDef {
  // La 4.ª técnica cuesta 1 barra, así que pega un 25 % más.
  const total = (damage / 10) * (base.cost > 0 ? 1.25 : 1);
  const m: MoveDef = {
    ...base, name, kind: "strike", startup: f(startup), active: f(active), recovery: f(recovery),
    damage: Math.round(total), hits: undefined, projectile: undefined, lunge: undefined, rise: undefined, launch: undefined,
    level: undefined, grab: false, unblockable: false, invuln: false, knockdown: total >= 13,
    box: { xo: 6, yt: 115, w: range > 2 ? 200 : range > 1 ? 112 : 74, h: 80 },
  };
  if (type === "p") {
    const big = spec.shape === "bigorb" || spec.shape === "quake";
    m.kind = "projectile";
    m.box = undefined;
    m.projectile = {
      shape: spec.shape, speed: startup >= 15 ? 360 : 620, y: spec.shape === "quake" ? 24 : 72,
      w: big ? 70 : 46, h: big ? 46 : 24, core: "#ffffff", glow, life: [0.5, 0.8, 1.5, 2.4][range - 1],
    };
    return m;
  }
  if (hits > 1 && type !== "a") {
    m.hits = hits;
    m.active = Math.max(m.active, hits * 0.07);
    m.damage = Math.max(1, Math.round(total / hits));
    m.hitstun = 0.22;
    m.knockback = 70;
  }
  if (type === "e") {
    m.active = Math.max(m.active, 0.2);
    m.lunge = [300, 500, 720, 900][range - 1];
  }
  if (type === "a") {
    Object.assign(m, { grab: true, unblockable: true, knockdown: true, box: { xo: 0, yt: 110, w: range > 1 ? 120 : 76, h: 85 } });
  }
  if (type === "t") {
    m.kind = "warp";
    m.invuln = true;
  }
  return m;
}

export function applySpecs(c: CharacterDef): CharacterDef {
  const spec = SPECS[c.name];
  if (!spec) return c;
  const normals: NonNullable<CharacterDef["normals"]> = {};
  spec.n.forEach(([name, startup, active, recovery, damage], i) => {
    normals[NORMAL_SLOTS[i]] = { name, startup: f(startup), active: f(active), recovery: f(recovery), damage: Math.round(damage / 10) };
  });
  // El jefe tiene 3 técnicas de base; la 4.ª se crea a partir de la primera.
  const specials = spec.s.map((s, i) => special(c.specials[i] ?? { ...c.specials[0], id: `${c.id}-4`, button: "kick" }, s, spec, c.palette.glow));
  return { ...c, maxHp: spec.hp / 10, normals, specials };
}
