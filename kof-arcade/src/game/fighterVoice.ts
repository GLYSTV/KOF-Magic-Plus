// F104: original non-verbal effort synthesis. No recordings, no speech or voice cloning.
export type Effort = "atk" | "hurt" | "spec" | "ko";
type Profile = readonly [pitch:number, formantScale:number, roughness:number, length:number];
const profiles:Record<string,Profile>={
 f1:[125,.95,.17,1.02], f2:[76,.72,.48,1.25], f3:[165,1.04,.14,.82], f4:[100,.85,.32,1.12],
 f5:[235,1.14,.17,.94], f6:[178,1.12,.19,.82], f8:[92,.79,.34,1.18], f9:[218,1.09,.25,.81],
 f11:[192,1.18,.29,.77], f12:[114,.92,.19,.91], f13:[244,1.22,.12,1.06], f14:[145,1.03,.24,1.05],
 f15:[158,1.09,.16,.85], f16:[132,1.0,.11,1.13], f17:[186,.98,.42,.81], f18:[104,.83,.32,1.13],
 f19:[222,1.05,.12,1.15], f20:[97,.87,.42,1.11], f21:[110,.88,.28,.88], f22:[258,1.23,.18,.72],
 f23:[151,1.02,.22,.94], f24:[173,1.13,.14,.93], f25:[83,.76,.4,1.34], f26:[207,1.16,.1,1.21],
 f30:[88,.82,.24,1.28], f31:[229,1.08,.2,1.04],
 abaddon:[61,.67,.64,1.35], abaddon_ascendido:[69,.74,.56,1.44], senor_abismo:[53,.61,.72,1.5],
};
export const EFFORT_RATE=22050;
const KEY="mba_original_efforts";
let enabled:boolean|undefined;
export function originalEffortsEnabled(){if(enabled!==undefined)return enabled;try{return enabled=localStorage.getItem(KEY)!=="off";}catch{return enabled=true;}}
export function setOriginalEffortsEnabled(value:boolean){enabled=value;try{localStorage.setItem(KEY,value?"on":"off");}catch{}}
export function voiceProfile(id:string):Profile{return profiles[id]??[135,1,.2,1];}
const shape:Record<Effort,readonly [number,number,number,number]> = {
 atk:[.24,1.27,.87,700],hurt:[.31,1.13,.7,430],spec:[.55,1.1,1.38,780],ko:[.75,.91,.57,520],
};
/** Deterministic bounded PCM: glottal harmonics through vowel-like resonances,
 * aspiration, pitch contour and a fade. Never called by the simulation. */
export function synthEffort(id:string,kind:Effort,variant=0):Float32Array{
 const [pitch,scale,rough,length]=voiceProfile(id),[duration,start,end,vowel]=shape[kind];
 let seed=2166136261;for(const c of id+kind+variant)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296*2-1;};
 const n=Math.round(duration*length*EFFORT_RATE),out=new Float32Array(n);
 let phase=0,noise=0,peak=0;
 const harmonics=18, gains=new Float32Array(harmonics);
 for(let j=0;j<harmonics;j++){
   const h=j+1,f=h*pitch*(start+end)*.5;
   const band=(center:number,width:number)=>Math.exp(-.5*((f-center*scale)/width)**2);
   gains[j]=(.09+band(vowel,250)*1.3+band(1250,380)*.65+band(2450,510)*.35)/Math.pow(h,.63);
 }
 for(let i=0;i<n;i++){
   const u=i/(n-1),t=i/EFFORT_RATE;
   const env=Math.min(1,u/.075)*Math.pow(Math.max(0,1-u),kind==="spec"?.72:1.5)*Math.min(1,(1-u)/.09);
   const f=pitch*(start+(end-start)*u)*(1+.07*Math.sin(u*Math.PI)+.018*Math.sin(t*44)+variant*.027);
   phase+=2*Math.PI*f/EFFORT_RATE;noise=.79*noise+.21*random();
   let voiced=0;for(let h=1;h<=harmonics;h++)voiced+=gains[h-1]*Math.sin(phase*h+h*.13+Math.sin(t*73)*rough*.23);
   const tremor=1-rough*.24+rough*.24*Math.sin(t*103);
   const value=Math.tanh(voiced*tremor*.85+noise*(.22+rough)*1.45)*env;
   out[i]=value;peak=Math.max(peak,Math.abs(value));
 }
 for(let i=0;i<n;i++)out[i]*=.76/Math.max(.001,peak);
 out[0]=0;out[n-1]=0;return out;
}
