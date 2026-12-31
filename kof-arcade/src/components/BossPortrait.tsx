import { useEffect, useRef } from "react";
import { bossArtProfile, drawBossPortrait } from "../game/bossArt";
import type { CharacterDef } from "../game/characters";
import { animeEnabled } from "../game/animeVisual";

/** Same original boss artwork as combat, rendered once when an identity changes. */
export default function BossPortrait({char,className=""}:{char:CharacterDef;className?:string}){
  const ref=useRef<HTMLCanvasElement>(null);
  const art=bossArtProfile(char.id),anime=animeEnabled();
  useEffect(()=>{
    const canvas=ref.current,ctx=canvas?.getContext("2d");
    if(canvas&&ctx&&art&&anime)drawBossPortrait(ctx,art,0,0,canvas.width,canvas.height);
  },[art,anime]);
  if(!art||!anime)return <span aria-label={char.name} className={`grid place-items-center bg-slate-950 font-bold ${className}`}>{char.name[0]}</span>;
  return <canvas ref={ref} width={144} height={168} role="img" aria-label={char.name} className={className}/>;
}
