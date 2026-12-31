import BossPortrait from "./BossPortrait";
import { useState } from "react";
import { BOSS, CHARACTERS, SECRET_BOSSES, moveList } from "../game/characters";
import { ART } from "./SelectScreen";
import { getUnlockedSecretBosses, type ChampionshipStats } from "../game/championship";
import { presentationOf } from "../game/rosterPresentation";
export default function CodexScreen({stats,onBack}:{stats:ChampionshipStats;onBack:()=>void}){
  const [query,setQuery]=useState("");
  const [id,setId]=useState(CHARACTERS[0].id);
  const roster=[...CHARACTERS,BOSS,...SECRET_BOSSES.filter(c=>getUnlockedSecretBosses(stats).includes(c.name))];
  const selected=roster.find(c=>c.id===id)??roster[0];
  const results=roster.filter(c=>`${c.name} ${c.title} ${presentationOf(c.id).element}`.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  return <main className="min-h-dvh bg-[#080c17] p-3 text-white sm:p-6">
    <div className="mx-auto max-w-6xl">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <button className="rounded border border-slate-600 px-4 py-2" onClick={onBack}>← Menú</button>
        <h1 className="text-xl font-bold text-amber-200">Galería de luchadores</h1>
        <input type="search" placeholder="Buscar luchador o elemento" aria-label="Buscar luchador" value={query} onChange={e=>setQuery(e.target.value)} className="rounded border border-slate-600 bg-slate-900 px-3 py-2 text-white"/>
      </header>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(240px,1fr)_2fr]">
        <nav aria-label="Luchadores" className="grid max-h-[55dvh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4 lg:max-h-[75dvh] lg:grid-cols-3">
          {results.map(c=><button key={c.id} onClick={()=>setId(c.id)} aria-pressed={selected.id===c.id} className={`overflow-hidden rounded-lg border text-xs ${selected.id===c.id?"border-amber-300 bg-slate-700":"border-slate-700 bg-slate-950"}`}>
            {c.boss?<BossPortrait char={c} className="aspect-square w-full object-cover"/>:ART[c.id]?<img loading="lazy" src={ART[c.id]} alt="" className="aspect-square w-full object-cover object-top"/>:<div className="grid aspect-square place-items-center text-2xl font-bold" style={{backgroundColor:c.palette.second}}>{c.name[0]}</div>}
            <div className="p-1">{c.name}</div>
          </button>)}
          {!results.length&&<p className="col-span-full text-sm text-slate-300">No hay resultados.</p>}
        </nav>
        <section className="min-w-0 rounded-xl border border-slate-700 bg-slate-900 p-4">
          <header className="flex items-start gap-4">
            {selected.boss?<BossPortrait char={selected} className="h-32 w-24 shrink-0 rounded object-cover"/>:ART[selected.id]&&<img src={ART[selected.id]} alt={selected.name} className="h-32 w-24 rounded object-cover object-top"/>}
            <div><h2 className="text-2xl font-bold text-amber-100">{selected.name}</h2><p className="text-sm text-slate-300">{selected.title} · {presentationOf(selected.id).element}</p><p className="mt-2">{selected.blurb}</p>
              <p className="mt-2 text-sm text-amber-200">Vida {selected.maxHp??100} · Velocidad ×{selected.speed.toFixed(2)}</p></div>
          </header>
          <h3 className="mt-4 border-b border-slate-600 pb-2 font-bold text-amber-100">Movimientos y comandos</h3>
          <div className="max-h-[48dvh] overflow-y-auto">
            {moveList(selected).map((move,i)=><div key={i} className="grid gap-1 border-b border-slate-700 py-2 sm:grid-cols-[1fr_1fr]"><b className="text-sm">{move.name}</b><span className="text-sm text-cyan-200">{move.input}</span><p className="text-xs text-slate-300 sm:col-span-2">{move.note}</p></div>)}
          </div>
        </section>
      </div>
      {roster.length<CHARACTERS.length+1+SECRET_BOSSES.length&&<p className="mt-3 text-xs text-slate-400">Los jefes secretos aparecerán aquí cuando los desbloquees en el campeonato.</p>}
    </div>
  </main>;
}
