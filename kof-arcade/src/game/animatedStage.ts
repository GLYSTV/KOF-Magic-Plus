// Animación ambiental 2D sobre las imágenes originales de MAGIC BATTLE ARENA.
// Coordenadas en el espacio fijo de pantalla 960x540, independientes de la física.
type Ctx = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Kind = "water" | "fall" | "lava" | "flame" | "wind" | "crowd" | "cloud";
interface Zone {
  kind: Kind;
  x: number; y: number; w: number; h: number;
  amount: number;
  polygon?: readonly Point[];
}
interface Mist { x: number; y: number; w: number; h: number; opacity: number; color: string }
interface Drift { kind: "petal" | "dust" | "ash"; x: number; y: number; w: number; h: number; count: number }
interface Profile {
  zones: Zone[];
  mist?: Mist[];
  drift?: Drift[];
  lighthouse?: { x: number; y: number };
}

// Se conserva la cara, el pelo, la ropa y el lugar de cada espectador.
// Con una foto plana sólo se animan pequeños movimientos de cabeza/hombros;
// aplaudir o levantar brazos completamente requiere fotogramas adicionales.
const z = (kind: Kind, x: number, y: number, w: number, h: number, amount = 2, polygon?: readonly Point[]): Zone =>
  ({ kind, x, y, w, h, amount, polygon });
const poly = (kind: Kind, points: readonly Point[], amount = 3): Zone => {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys));
  return z(kind, x, y, Math.ceil(Math.max(...xs)) - x, Math.ceil(Math.max(...ys)) - y, amount, points);
};
const flame = (x: number, y: number, w = 34, h = 39) => z("flame", x - w / 2, y - h, w, h, 3.8);
const person = (x: number, y: number, w: number, h: number, amount = 2) =>
  z("crowd", x - w / 2, y, w, h, amount);
const tails = (x1: number, y1: number, x2: number, y2: number) => [
  z("wind", x1, y1, 87, 43, 2.6), z("wind", x2, y2, 87, 43, 2.6),
];

const PROFILES: Record<string, Profile> = {
  mba_templo: {
    zones: [
      ...tails(33, 173, 836, 173), z("wind", 125, 5, 116, 101, 2.1), z("wind", 739, 0, 104, 104, 2.1),
      z("cloud", 238, 0, 138, 53, 2.4), z("cloud", 752, 22, 55, 37, 2.1),
      flame(316, 246, 20, 30), flame(642, 246, 20, 30),
      z("flame", 24, 260, 21, 41, 1.5), z("flame", 915, 260, 23, 42, 1.5),
    ],
    drift: [{ kind: "petal", x: 105, y: 39, w: 235, h: 267, count: 15 }, { kind: "petal", x: 715, y: 23, w: 135, h: 282, count: 12 }],
  },
  mba_playa: {
    zones: [
      poly("water", [[312,188],[593,188],[635,200],[715,200],[715,220],[631,221],[631,255],[315,255]], 5.5),
      poly("water", [[641,245],[716,247],[716,260],[857,260],[857,274],[636,267]], 4),
      z("wind", 238, 0, 158, 105, 3), z("wind", 715, 0, 96, 91, 3),
      ...tails(26, 178, 842, 181), z("cloud", 337, 60, 146, 64, 2.0),
    ],
  },
  mba_montanas: {
    zones: [
      poly("fall", [[169,102],[226,116],[240,140],[249,204],[272,284],[220,284],[201,245],[186,189]], 7),
      z("wind", 140, 0, 60, 43, 2), z("wind", 763, 185, 64, 81, 2),
      ...tails(31, 177, 836, 177), z("cloud", 268, 12, 102, 42, 2),
    ],
    mist: [{ x: 232, y: 257, w: 87, h: 31, opacity: .15, color: "201,227,242" }, { x: 466, y: 227, w: 153, h: 19, opacity: .11, color: "184,219,243" }],
    drift: [{ kind: "petal", x: 128, y: 18, w: 110, h: 263, count: 10 }],
  },
  mba_desierto: {
    zones: [
      ...tails(31, 180, 836, 180), ...[138,319,639,821].map(x=>flame(x,249)),
      z("wind", 560, 119, 79, 57, 2), z("cloud", 180, 13, 137, 47, 2.5),
    ],
    mist: [{ x: 492, y: 306, w: 103, h: 16, opacity: .12, color: "238,177,96" }],
    drift: [{ kind: "dust", x: 358, y: 230, w: 247, h: 90, count: 32 }],
  },
  mba_barrio: {
    zones: [
      // Las pequeñas máscaras no tocan los edificios, el grafiti ni el piso.
      person(32,185,37,49,1.9), person(108,208,28,42,2.1), person(143,190,31,53,1.8),
      person(217,235,37,48,2.1), person(301,216,32,47,2.0), person(364,212,30,49,1.9),
      person(415,214,29,48,1.6), person(505,251,36,43,2.3), person(546,254,34,39,2.0),
      person(573,206,27,50,1.5), person(606,211,24,45,1.4), person(631,213,24,44,1.7),
      person(655,213,23,44,1.6), person(687,208,30,46,1.8), person(758,239,39,46,1.8),
      person(827,195,31,58,2.4), person(924,237,36,57,2.2),
      ...tails(30, 171, 836, 171),
      z("wind", 182, 4, 65, 66, 1.7), z("wind", 366, 78, 112, 80, 2.2),
      z("wind", 485, 121, 130, 53, 1.8),
    ],
  },
  mba_boxeo: {
    // Bandas entre las cuerdas, nunca se mueven las cuerdas o las esquinas.
    zones: [
      ...tails(56, 147, 813, 150),
      ...[164,185,208,229,250,318,340,361,385,412,437,461,484,510,538,564,587,613,642,708,729,754,775,800,922,942].map((x,i)=>person(x, 192 + i%3*9, 19, 34, 1.8)),
      ...[169,193,221,247,313,338,375,412,438,477,521,548,574,595,628,654,697,731,761,787].map((x,i)=>person(x, 259 + i%2*2, 22, 19, 1.4)),
      ...[166,207,235,270,321,365,401,446,475,521,562,601,648,700,741,781].map(x=>person(x, 297, 24, 19, 1.3)),
    ],
  },
  mba_murallas: {
    zones: [
      z("wind",337,16,48,23,3.3), z("wind",632,16,48,23,3.3),
      z("wind",45,188,75,48,2), z("wind",304,208,60,37,2), z("wind",601,207,58,38,2), z("wind",837,187,73,48,2),
      flame(35,246,53,53), flame(182,268,33,35), flame(780,268,33,35), flame(933,246,50,53),
      z("cloud", 179, 22, 90, 44, 2.4), z("cloud", 431, 32, 130, 45, 2.2),
    ],
  },
  mba_volcan: {
    zones: [
      poly("lava", [[439,72],[481,71],[480,113],[465,144],[461,173],[438,207],[422,208],[439,176],[447,144]], 6),
      poly("lava", [[490,72],[509,74],[532,117],[540,147],[572,186],[578,203],[563,204],[541,171],[510,149],[502,112]], 5),
      flame(482,71,90,66),
      poly("lava", [[168,147],[224,166],[239,193],[255,228],[275,278],[229,275],[213,242],[200,195],[174,177]], 8),
      poly("lava", [[502,228],[557,218],[546,239],[543,290],[493,294],[487,258]], 7),
      poly("lava", [[717,181],[740,174],[729,209],[727,242],[709,287],[675,278],[688,246],[692,212]], 8),
      ...[39,186,778,924].map((x,i)=>flame(x,i===0||i===3?268:249,43,52)),
      ...tails(47,178,836,178),
    ],
    drift: [{ kind: "ash", x: 115, y: 0, w: 730, h: 292, count: 42 }],
    mist: [{ x: 479, y: 20, w: 105, h: 20, opacity: .13, color: "44,27,36" }],
  },
  mba_neblina: {
    zones: [
      poly("fall", [[228,199],[246,204],[255,230],[265,286],[246,279],[236,250]], 5),
      poly("fall", [[741,165],[771,159],[778,177],[764,207],[754,258],[731,249],[735,199]], 6),
      flame(371,41,55,40), ...[158,357,605,811].map(x=>flame(x,253,39,48)),
      ...tails(37,181,836,178), z("wind", 133, 5, 94, 71, 2.3), z("wind", 780, 118, 48, 57, 2),
      z("cloud", 158, 105, 173, 71, 3.0), z("cloud", 314, 144, 212, 78, 3.5),
      z("cloud", 377, 221, 162, 68, 3.5), z("cloud", 100, 259, 193, 39, 3),
    ],
    mist: [
      {x: 240,y: 174,w: 102,h: 26,opacity:.21,color:"194,205,225"},
      {x: 452,y: 210,w: 114,h: 24,opacity:.25,color:"202,213,230"},
      {x: 535,y: 271,w: 126,h: 22,opacity:.23,color:"190,206,225"},
      {x: 200,y: 281,w: 105,h: 17,opacity:.22,color:"208,220,235"},
      {x: 763,y: 222,w: 72,h: 20,opacity:.15,color:"194,209,227"},
    ],
    drift: [{kind:"petal",x:100,y:14,w:155,h:284,count:10}],
  },
  mba_ring_mar: {
    zones: [
      poly("water", [[83,210],[548,210],[570,221],[776,223],[787,250],[166,250],[165,237],[113,237],[110,224],[82,224]], 6),
      ...[[170,265,108,19],[294,265,372,19],[682,265,108,19],[171,295,108,20],[294,295,372,20],[682,295,108,20],[170,330,108,19],[294,330,372,19],[682,330,108,19]].map(([x,y,w,h])=>z("water",x,y,w,h,4.4)),
      z("wind", 615, 104, 65, 55, 2), z("wind", 669, 96, 70, 49, 2),
      ...tails(47,162,835,162), flame(25,188,41,47), flame(935,188,39,48),
      z("cloud", 156, 69, 138, 62, 2.8), z("cloud", 515, 122, 110, 47, 2.8),
    ],
    lighthouse: { x: 753, y: 60 },
  },
};

export function isAnimatedStage(id: string): boolean { return Object.prototype.hasOwnProperty.call(PROFILES, id); }

const W = 960, H = 540, LOOP = 12, FPS = 24, TAU = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);
const noise = (i: number) => fract(Math.sin(i * 113.71 + 17.73) * 43758.5453);
const cycle = (p: number, cycles: number, phase = 0) => Math.sin(TAU * (p * cycles + phase));
function surface(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
}
function context(c: HTMLCanvasElement): Ctx {
  return c.getContext("2d", {alpha:true})!;
}

interface Patch { zone: Zone; mask: HTMLCanvasElement; work: HTMLCanvasElement; ctx: Ctx }
function patchFor(zone: Zone): Patch {
  const {w,h,x,y,polygon} = zone;
  const mask = surface(w,h), work = surface(w,h), m = context(mask);
  if (polygon) {
    // Bordes difuminados de la región para que nada cambie fuera del efecto.
    m.fillStyle = "#fff";
    m.filter = "blur(1.5px)";
    m.beginPath();
    polygon.forEach(([px,py],i)=> i ? m.lineTo(px-x,py-y) : m.moveTo(px-x,py-y));
    m.closePath(); m.fill();
  } else {
    m.save(); m.translate(w/2,h/2); m.scale(w/2,h/2);
    const g = m.createRadialGradient(0,0,.23,0,0,1);
    g.addColorStop(0,"rgba(255,255,255,1)");
    g.addColorStop(.62,"rgba(255,255,255,.93)");
    g.addColorStop(1,"rgba(255,255,255,0)");
    m.fillStyle=g; m.fillRect(-1,-1,2,2); m.restore();
  }
  return {zone, mask, work, ctx:context(work)};
}

// Registro opcional para sustituir las aproximaciones por sprites reales, con
// fotogramas de aplausos/celebraciones y transparencia. No inventa archivos.
export interface StageSprite {
  url: string;
  x: number; y: number; width: number; height: number;
  frameWidth: number; frameHeight: number; frames: number;
  fps: number; phase?: number; columns?: number;
}
const spriteLists = new Map<string, StageSprite[]>();
const spriteImages = new Map<string, HTMLImageElement>();
export function registerStageSprites(id: string, sprites: StageSprite[]) {
  spriteLists.set(id,sprites);
  if (active?.id===id) active.lastFrame=-1;
}

interface Active {
  id: string; img: HTMLImageElement;
  source: HTMLCanvasElement; overlay: HTMLCanvasElement;
  ctx: Ctx; patches: Patch[]; lastFrame: number;
}
let active: Active | undefined;
let enabled = true;
try {
  const saved = localStorage.getItem("mba.stageMotion");
  // En celulares el fondo queda fijo salvo que el jugador active el movimiento.
  enabled = saved ? saved !== "off" : !(navigator.maxTouchPoints > 0);
} catch { /* modo privado */ }
export function stageMotionEnabled() { return enabled; }
export function releaseAnimatedStage() { active=undefined; }
export function setStageMotionEnabled(value: boolean) {
  enabled=value;
  try { localStorage.setItem("mba.stageMotion",value?"on":"off"); } catch { /* opcional */ }
}
function prepare(id: string, img: HTMLImageElement): Active {
  const source = surface(W,H), overlay=surface(W,H);
  context(source).drawImage(img,0,0,W,H);
  return {id,img,source,overlay,ctx:context(overlay),patches:PROFILES[id].zones.map(patchFor),lastFrame:-1};
}

// Las texturas originales se desplazan en máscaras locales: no se añade un
// video, no se mueve la cámara y no se mueve el suelo.
function drawPatch(a: Active, patch: Patch, p: number, i: number) {
  const {zone:q,ctx:c,work,mask}=patch, {x,y,w,h,kind,amount}=q;
  const seed=noise(i+5);
  c.globalCompositeOperation="source-over"; c.globalAlpha=1; c.clearRect(0,0,w,h);
  if (kind==="water" || kind==="fall" || kind==="lava") {
    if (kind==="water") {
      // Olas: bandas horizontales, con desplazamiento suave a través de Y.
      for(let sy=0;sy<h;sy+=5){
        const sh=Math.min(5,h-sy);
        const dx=cycle(p,4,seed+sy*.018)*amount;
        const dy=cycle(p,3,seed)*1.25;
        c.drawImage(a.source,x+dx,y+sy+dy,w,sh,0,sy,w,sh);
      }
    } else {
      // Una muestra continua evita cortes horizontales en cascadas y lava.
      const dx=cycle(p,3,seed)*amount*.24, dy=cycle(p,4,seed)*amount*.65;
      c.drawImage(a.source,x+dx,y+dy,w,h,0,0,w,h);
    }
    if(kind!=="water"){
      const count=Math.max(5,Math.round(w/8));
      for(let j=0;j<count;j++){
        const v=fract(p*(kind==="lava"?4:6)+noise(j+i*67));
        const sx=4+noise(j*7+i*19)*(w-8), yy=v*h;
        const len=8+noise(j*17+i)*Math.min(23,h*.18);
        c.strokeStyle=kind==="lava" ? "rgba(255,224,101,.27)" : "rgba(228,248,255,.28)";
        c.lineWidth=1+noise(j+21)*1.2; c.globalAlpha=Math.sin(Math.PI*v);
        c.beginPath(); c.moveTo(sx,yy); c.lineTo(sx+cycle(p,2,j)*2,yy+len); c.stroke();
      }
      c.globalAlpha=1;
    }
  } else {
    // Cabezas/cuerpos: traslación mínima del recorte original, con transición
    // suave al fondo. Cada máscara tiene un ritmo y fase independientes.
    const k=kind==="crowd" ? 3+i%4 : kind==="flame" ? 11+i%4 : kind==="cloud" ? 1 : 3+i%2;
    const dx=cycle(p,k,seed)*amount;
    const dy=kind==="crowd" ? cycle(p,k,seed+.31)*amount*.63 : kind==="flame" ? cycle(p,k+2,seed)*amount : cycle(p,k,seed+.4)*amount*.4;
    c.drawImage(a.source,x+dx,y+dy,w,h,0,0,w,h);
    if(kind==="flame"){
      c.globalAlpha=.1+.07*cycle(p,12,seed);
      c.fillStyle="#ffbc42"; c.fillRect(0,0,w,h); c.globalAlpha=1;
    }
  }
  c.globalCompositeOperation="destination-in"; c.drawImage(mask,0,0);
  c.globalCompositeOperation="source-over";
  a.ctx.drawImage(work,x,y);
}

function drawMist(c: Ctx, m: Mist, p:number, i:number) {
  // Neblina suave con opacidad y posición periódicas, sólo detrás del piso.
  const dx=cycle(p,1,i*.23)*m.w*.36, dy=cycle(p,2,i*.11)*m.h*.14;
  c.save(); c.translate(m.x+dx,m.y+dy); c.scale(m.w,m.h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,`rgba(${m.color},${m.opacity*(.8+.2*cycle(p,2,i*.23))})`);
  g.addColorStop(.54,`rgba(${m.color},${m.opacity*.48})`); g.addColorStop(1,`rgba(${m.color},0)`);
  c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
}
function drawDrift(c:Ctx,d:Drift,p:number,i:number){
  c.save(); c.beginPath(); c.rect(d.x,d.y,d.w,d.h); c.clip();
  for(let n=0;n<d.count;n++){
    const seed=i*100+n, q=fract(p*(1+n%3)+noise(seed));
    const alpha=Math.sin(Math.PI*q);
    const x=d.x+(d.kind==="dust"?q:noise(seed+340))*d.w+cycle(p,2,noise(seed))*(d.kind==="petal"?14:7);
    const y=d.y+(d.kind==="ash"?1-q:d.kind==="dust"?noise(seed+195):q)*d.h;
    c.save(); c.translate(x,y);
    if(d.kind==="petal"){
      c.rotate(TAU*(p*(1+n%3)+noise(seed+216)));
      c.fillStyle=`rgba(255,140,201,${alpha*.8})`;
      c.beginPath(); c.ellipse(0,0,2.5+noise(seed)*1.5,1.3,0,0,TAU); c.fill();
    } else {
      c.fillStyle=d.kind==="ash"?`rgba(255,146,45,${alpha*.6})`:`rgba(244,204,146,${alpha*.45})`;
      c.fillRect(0,0,d.kind==="dust"?2.7:1.5,1.5);
    }
    c.restore();
  }
  c.restore();
}
function drawSprites(a: Active, elapsed: number) {
  for(const s of spriteLists.get(a.id)??[]){
    if(!s.frames||!s.fps||s.width<=0||s.height<=0) continue;
    let im=spriteImages.get(s.url);
    if(!im){im=new Image(); im.src=s.url; spriteImages.set(s.url,im);}
    if(!im.complete||!im.naturalWidth) continue;
    const f=Math.floor(elapsed*s.fps+(s.phase??0))%s.frames;
    const cols=s.columns??Math.max(1,Math.floor(im.naturalWidth/s.frameWidth));
    a.ctx.drawImage(im,(f%cols)*s.frameWidth,Math.floor(f/cols)*s.frameHeight,s.frameWidth,s.frameHeight,s.x,s.y,s.width,s.height);
  }
}
export function drawAnimatedStage(ctx: Ctx,id:string,img:HTMLImageElement,seconds:number) {
  ctx.drawImage(img,0,0,W,H); // original sin modificar ni oscurecer
  if(!enabled||!isAnimatedStage(id)) return;
  if(!active||active.id!==id||active.img!==img) active=prepare(id,img);
  const a=active, profile=PROFILES[id];
  const elapsed=((seconds%LOOP)+LOOP)%LOOP;
  const frame=Math.floor(elapsed*FPS+1e-7)%(LOOP*FPS);
  if(frame!==a.lastFrame){
    a.lastFrame=frame;
    const p=frame/(LOOP*FPS);
    const c=a.ctx; c.clearRect(0,0,W,H);
    for(let i=0;i<a.patches.length;i++) drawPatch(a,a.patches[i],p,i);
    for(let i=0;i<(profile.mist?.length??0);i++) drawMist(c,profile.mist![i],p,i);
    for(let i=0;i<(profile.drift?.length??0);i++) drawDrift(c,profile.drift![i],p,i);
    if(profile.lighthouse){
      const {x,y}=profile.lighthouse;
      c.save(); c.translate(x,y); c.rotate(cycle(p,1)*.12);
      const g=c.createLinearGradient(0,0,-185,0); g.addColorStop(0,"rgba(255,242,184,.26)"); g.addColorStop(1,"rgba(255,242,184,0)");
      c.fillStyle=g; c.beginPath(); c.moveTo(0,-2); c.lineTo(-185,-13); c.lineTo(-185,20); c.closePath(); c.fill(); c.restore();
    }
    drawSprites(a,seconds);
  }
  ctx.drawImage(a.overlay,0,0);
}
