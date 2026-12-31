import { BOSS, CHARACTERS, type CharacterDef } from "./characters";
import { DIFFICULTIES, STAGES, TEAM_SIZE } from "./types";
import type { MatchConfig } from "./engine";

export const CHAPTERS = [
  { title:"El juramento del dragón", story:"Una grieta azul despierta bajo el templo. Los campeones deben ganar el derecho a investigar.", stage:"mba_templo", rivals:["f3","f6","f12"], difficulty:0 },
  { title:"Las murallas divididas", story:"Las antiguas alianzas se fracturan. Una guardia real protege el sello que mantiene cerrado el portal.", stage:"mba_murallas", rivals:["f8","f16","f23"], difficulty:1 },
  { title:"El invierno de cristal", story:"La magia del reino se congela en pleno verano. El equipo llega al palacio en busca de la llave glacial.", stage:"santuario", rivals:["f13","f17","f19"], difficulty:1 },
  { title:"El corazón del volcán", story:"Una forja olvidada guarda la segunda llave. Sus custodios solo reconocen a quienes demuestran valor.", stage:"mba_volcan", rivals:["f5","f9","f14"], difficulty:2 },
  { title:"Eclipse sobre la arena", story:"La oscuridad toma el coliseo. Aldric y Brom se enfrentan a la corrupción que amenaza los reinos.", stage:"mazmorra", rivals:["f2","f21","f31"], difficulty:2 },
  { title:"El último sello", story:"Abaddón aguarda más allá de la grieta. Si cae, el portal se cerrará y los campeones decidirán el futuro de la arena.", stage:"dragon", rivals:[BOSS.id], difficulty:3 },
] as const;
export type CampaignSave = { version: 1; team: string[]; chapter: number };
const KEY = "mba_campaign_v1";
const lookup = (id:string) => CHARACTERS.find(c => c.id === id);
export function validateCampaign(value: unknown): CampaignSave | null {
  if(!value || typeof value !== "object") return null;
  const c = value as Partial<CampaignSave>;
  if(c.version!==1 || !Array.isArray(c.team) || c.team.length!==TEAM_SIZE || new Set(c.team).size!==TEAM_SIZE ||
    !c.team.every(id=>typeof id==="string"&&!!lookup(id)) || typeof c.chapter!=="number" ||
    !Number.isInteger(c.chapter) || c.chapter<0 || c.chapter>CHAPTERS.length) return null;
  return {version:1,team:[...c.team],chapter:c.chapter};
}
export function loadCampaign(): CampaignSave | null {
  try { return validateCampaign(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { return null; }
}
export function saveCampaign(save: CampaignSave) {
  const valid=validateCampaign(save);
  if(!valid) return false;
  try {localStorage.setItem(KEY,JSON.stringify(valid));return true;} catch {return false;}
}
export function campaignTeam(save:CampaignSave):CharacterDef[] {return save.team.map(id=>lookup(id)!);}
export function campaignOpponents():CharacterDef[][] {
  return CHAPTERS.map(ch=>ch.rivals.map(id=>id===BOSS.id?BOSS:lookup(id)!));
}
export function campaignConfig(team:CharacterDef[], chapter:number):MatchConfig {
  const item=CHAPTERS[chapter];
  if(!item)throw new Error("Capítulo inexistente");
  const stage=STAGES.find(s=>s.id===item.stage)!;
  return { teams:[team,campaignOpponents()[chapter]], stage, difficulty:DIFFICULTIES[item.difficulty],player2:"cpu" };
}
/** Advance only the chapter actually won, so replays never skip a chapter. */
export function completeChapter(save:CampaignSave, index:number):CampaignSave {
  return save.chapter===index && index<CHAPTERS.length ? {...save,chapter:index+1} : save;
}
